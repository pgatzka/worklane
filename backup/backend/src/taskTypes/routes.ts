import type { FastifyInstance } from 'fastify'
import { currentUser, httpError } from '../auth/routes.ts'
import {
  NOTE_MAX_LENGTH,
  TASK_TYPE_COLORS,
  TASK_TYPE_ICONS,
  TASK_TYPE_NAME_MAX_LENGTH,
} from '../db/schema.ts'
import type { ProjectRepository } from '../projects/repository.ts'
import type { TaskStateRepository } from '../taskStates/repository.ts'
import {
  TaskTypeInUseError,
  TaskTypeNameTakenError,
  WorkflowStateInUseError,
} from './repository.ts'
import type {
  TaskTypeInput,
  TaskTypeRepository,
  Workflow,
} from './repository.ts'

// Also what an account sends to change the workflow of a type.
const workflowSchema = {
  type: 'object',
  required: ['startStateId', 'stateIds', 'transitions'],
  additionalProperties: false,
  properties: {
    // The state a new task of the type gets.
    startStateId: { type: 'string', format: 'uuid' },
    stateIds: {
      type: 'array',
      items: { type: 'string', format: 'uuid' },
      uniqueItems: true,
    },
    // The moves a task of the type can make.
    transitions: {
      type: 'array',
      items: {
        type: 'object',
        required: ['fromStateId', 'toStateId'],
        additionalProperties: false,
        properties: {
          fromStateId: { type: 'string', format: 'uuid' },
          toStateId: { type: 'string', format: 'uuid' },
          description: {
            type: 'string',
            maxLength: NOTE_MAX_LENGTH,
            default: '',
          },
        },
      },
    },
  },
} as const

const taskTypeSchema = {
  type: 'object',
  required: [
    'id',
    'projectId',
    'name',
    'description',
    'color',
    'icon',
    'taskCount',
    'workflow',
  ],
  properties: {
    id: { type: 'string' },
    projectId: { type: 'string' },
    name: { type: 'string' },
    description: { type: 'string' },
    color: { type: 'string', enum: TASK_TYPE_COLORS },
    icon: { type: 'string', enum: TASK_TYPE_ICONS },
    // How many tasks have the type; it can be deleted when this is 0.
    taskCount: { type: 'integer' },
    workflow: workflowSchema,
  },
} as const

const inputProperties = {
  // \S: at least one character that is not whitespace.
  name: {
    type: 'string',
    maxLength: TASK_TYPE_NAME_MAX_LENGTH,
    pattern: '\\S',
  },
  description: { type: 'string', maxLength: NOTE_MAX_LENGTH, default: '' },
  color: { type: 'string', enum: TASK_TYPE_COLORS },
  icon: { type: 'string', enum: TASK_TYPE_ICONS },
} as const

const newTaskTypeSchema = {
  type: 'object',
  required: ['projectId', 'name', 'color', 'icon'],
  additionalProperties: false,
  properties: {
    projectId: { type: 'string', format: 'uuid' },
    ...inputProperties,
  },
} as const

const changedTaskTypeSchema = {
  type: 'object',
  required: ['name', 'color', 'icon'],
  additionalProperties: false,
  properties: inputProperties,
} as const

const taskTypeQuerySchema = {
  type: 'object',
  properties: { projectId: { type: 'string', format: 'uuid' } },
} as const

const taskTypeParamsSchema = {
  type: 'object',
  required: ['id'],
  properties: { id: { type: 'string', format: 'uuid' } },
} as const

type TaskTypeParams = { Params: { id: string } }

function nameTaken(error: unknown) {
  return error instanceof TaskTypeNameTakenError
    ? httpError(409, 'This project has a type with this name.', 'name_taken')
    : error
}

export function registerTaskTypeRoutes(
  app: FastifyInstance,
  taskTypes: TaskTypeRepository,
  taskStates: TaskStateRepository,
  projects: ProjectRepository,
) {
  // All task types, or with ?projectId= the types of one project.
  app.get<{ Querystring: { projectId?: string } }>(
    '/api/task-types',
    {
      schema: {
        querystring: taskTypeQuerySchema,
        response: { 200: { type: 'array', items: taskTypeSchema } },
      },
    },
    (request) => taskTypes.list(request.query.projectId),
  )

  app.post<{ Body: TaskTypeInput & { projectId: string } }>(
    '/api/task-types',
    { schema: { body: newTaskTypeSchema, response: { 201: taskTypeSchema } } },
    async (request, reply) => {
      const user = currentUser(request)
      const { projectId, name, description, color, icon } = request.body
      if (!(await projects.find(projectId, user.id))) {
        throw httpError(400, 'There is no such project.', 'unknown_project')
      }
      try {
        const type = await taskTypes.create(
          projectId,
          { name: name.trim(), description: description.trim(), color, icon },
          user.id,
        )
        return await reply.status(201).send(type)
      } catch (error) {
        throw nameTaken(error)
      }
    },
  )

  app.patch<TaskTypeParams & { Body: TaskTypeInput }>(
    '/api/task-types/:id',
    {
      schema: {
        params: taskTypeParamsSchema,
        body: changedTaskTypeSchema,
        response: { 200: taskTypeSchema },
      },
    },
    async (request) => {
      const { name, description, color, icon } = request.body
      try {
        const type = await taskTypes.update(
          request.params.id,
          { name: name.trim(), description: description.trim(), color, icon },
          currentUser(request).id,
        )
        if (!type) {
          throw httpError(404, 'There is no such task type.')
        }
        return type
      } catch (error) {
        throw nameTaken(error)
      }
    },
  )

  // Replaces the workflow of a type: the states a task of the type can be
  // in, the state a new one gets, and the moves between them. Every state
  // is one of the project. The start state is open, so that a new task
  // counts as not started, and one state is done, so that a task can be
  // finished.
  app.put<TaskTypeParams & { Body: Workflow }>(
    '/api/task-types/:id/workflow',
    {
      schema: {
        params: taskTypeParamsSchema,
        body: workflowSchema,
        response: { 200: taskTypeSchema },
      },
    },
    async (request) => {
      const type = await taskTypes.find(request.params.id)
      if (!type) {
        throw httpError(404, 'There is no such task type.')
      }
      const { startStateId, stateIds, transitions } = request.body
      const states = (await taskStates.list(type.projectId)).filter((state) =>
        stateIds.includes(state.id),
      )
      if (states.length < stateIds.length) {
        throw httpError(
          400,
          'The project has no such task state.',
          'unknown_state',
        )
      }
      if (
        !states.some(
          (state) => state.id === startStateId && state.type === 'open',
        )
      ) {
        throw httpError(
          400,
          'The start state must be an open state of the workflow.',
          'invalid_start',
        )
      }
      if (!states.some((state) => state.type === 'done')) {
        throw httpError(
          400,
          'A workflow needs at least one state of the type done.',
          'no_done',
        )
      }
      const seen = new Set<string>()
      for (const { fromStateId, toStateId } of transitions) {
        const key = `${fromStateId} ${toStateId}`
        if (
          fromStateId === toStateId ||
          !stateIds.includes(fromStateId) ||
          !stateIds.includes(toStateId) ||
          seen.has(key)
        ) {
          throw httpError(
            400,
            'Every transition goes between two different states of the workflow, and only once.',
            'invalid_transition',
          )
        }
        seen.add(key)
      }
      try {
        const changed = await taskTypes.setWorkflow(
          type.id,
          {
            startStateId,
            stateIds,
            transitions: transitions.map((transition) => ({
              ...transition,
              description: transition.description.trim(),
            })),
          },
          currentUser(request).id,
        )
        if (!changed) {
          throw httpError(404, 'There is no such task type.')
        }
        return changed
      } catch (error) {
        if (error instanceof WorkflowStateInUseError) {
          throw httpError(
            409,
            'Tasks of this type are in a state that the workflow would lose.',
            'state_in_use',
          )
        }
        throw error
      }
    },
  )

  app.delete<TaskTypeParams>(
    '/api/task-types/:id',
    { schema: { params: taskTypeParamsSchema } },
    async (request, reply) => {
      if (!(await taskTypes.find(request.params.id))) {
        throw httpError(404, 'There is no such task type.')
      }
      try {
        await taskTypes.delete(request.params.id)
      } catch (error) {
        if (error instanceof TaskTypeInUseError) {
          throw httpError(409, 'Tasks have this type.', 'in_use')
        }
        throw error
      }
      return reply.status(204).send()
    },
  )
}
