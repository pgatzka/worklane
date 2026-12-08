import type { FastifyInstance } from 'fastify'
import { currentUser, httpError } from '../auth/routes.ts'
import {
  NOTE_MAX_LENGTH,
  TASK_STATE_NAME_MAX_LENGTH,
  TASK_STATE_TYPES,
} from '../db/schema.ts'
import type { ProjectRepository } from '../projects/repository.ts'
import type { TaskTypeRepository } from '../taskTypes/repository.ts'
import { TaskStateInUseError, TaskStateNameTakenError } from './repository.ts'
import type {
  TaskState,
  TaskStateInput,
  TaskStateRepository,
} from './repository.ts'

const taskStateSchema = {
  type: 'object',
  required: ['id', 'projectId', 'name', 'description', 'type', 'taskCount'],
  properties: {
    id: { type: 'string' },
    projectId: { type: 'string' },
    name: { type: 'string' },
    description: { type: 'string' },
    type: { type: 'string', enum: TASK_STATE_TYPES },
    // How many tasks are in the state; it can be deleted when this is 0.
    taskCount: { type: 'integer' },
  },
} as const

const inputProperties = {
  // \S: at least one character that is not whitespace.
  name: {
    type: 'string',
    maxLength: TASK_STATE_NAME_MAX_LENGTH,
    pattern: '\\S',
  },
  description: { type: 'string', maxLength: NOTE_MAX_LENGTH, default: '' },
  type: { type: 'string', enum: TASK_STATE_TYPES },
} as const

const newTaskStateSchema = {
  type: 'object',
  required: ['projectId', 'name', 'type'],
  additionalProperties: false,
  properties: {
    projectId: { type: 'string', format: 'uuid' },
    ...inputProperties,
  },
} as const

const changedTaskStateSchema = {
  type: 'object',
  required: ['name', 'type'],
  additionalProperties: false,
  properties: inputProperties,
} as const

const taskStateQuerySchema = {
  type: 'object',
  properties: { projectId: { type: 'string', format: 'uuid' } },
} as const

const taskStateParamsSchema = {
  type: 'object',
  required: ['id'],
  properties: { id: { type: 'string', format: 'uuid' } },
} as const

type TaskStateParams = { Params: { id: string } }

function nameTaken(error: unknown) {
  return error instanceof TaskStateNameTakenError
    ? httpError(409, 'This project has a state with this name.', 'name_taken')
    : error
}

function notFound() {
  return httpError(404, 'There is no such task state.')
}

export function registerTaskStateRoutes(
  app: FastifyInstance,
  taskStates: TaskStateRepository,
  taskTypes: TaskTypeRepository,
  projects: ProjectRepository,
) {
  // Every project keeps a state of the type open and one of the type
  // done, so that a new task type can get a workflow. Every workflow keeps
  // its start state, which is open, and one state of the type done. This
  // throws when the project or a workflow would lose one of them with
  // `state` gone or no longer of its type.
  async function checkCanLose(state: TaskState) {
    const types = await taskTypes.list(state.projectId)
    const states = await taskStates.list(state.projectId)
    const startOf = types.find(
      (type) => type.workflow.startStateId === state.id,
    )
    if (startOf) {
      throw httpError(
        409,
        `New tasks of the type ${startOf.name} get this state. Give its workflow another start state first.`,
        'is_start',
      )
    }
    if (state.type === 'in_progress') {
      return
    }
    const others = states.filter(
      (each) => each.type === state.type && each.id !== state.id,
    )
    if (others.length === 0) {
      throw httpError(
        409,
        state.type === 'open'
          ? 'A project needs at least one state of the type open.'
          : 'A project needs at least one state of the type done.',
        state.type === 'open' ? 'last_open' : 'last_done',
      )
    }
    const lastDoneOf =
      state.type === 'done' &&
      types.find(
        ({ workflow }) =>
          workflow.stateIds.includes(state.id) &&
          !others.some((other) => workflow.stateIds.includes(other.id)),
      )
    if (lastDoneOf) {
      throw httpError(
        409,
        `This is the only done state in the workflow of the type ${lastDoneOf.name}. Add another one to it first.`,
        'last_done',
      )
    }
  }

  // All task states, or with ?projectId= the states of one project.
  app.get<{ Querystring: { projectId?: string } }>(
    '/api/task-states',
    {
      schema: {
        querystring: taskStateQuerySchema,
        response: { 200: { type: 'array', items: taskStateSchema } },
      },
    },
    (request) => taskStates.list(request.query.projectId),
  )

  app.post<{ Body: TaskStateInput & { projectId: string } }>(
    '/api/task-states',
    {
      schema: { body: newTaskStateSchema, response: { 201: taskStateSchema } },
    },
    async (request, reply) => {
      const user = currentUser(request)
      const { projectId, name, description, type } = request.body
      if (!(await projects.find(projectId, user.id))) {
        throw httpError(400, 'There is no such project.', 'unknown_project')
      }
      try {
        const state = await taskStates.create(
          projectId,
          { name: name.trim(), description: description.trim(), type },
          user.id,
        )
        return await reply.status(201).send(state)
      } catch (error) {
        throw nameTaken(error)
      }
    },
  )

  app.patch<TaskStateParams & { Body: TaskStateInput }>(
    '/api/task-states/:id',
    {
      schema: {
        params: taskStateParamsSchema,
        body: changedTaskStateSchema,
        response: { 200: taskStateSchema },
      },
    },
    async (request) => {
      const { name, description, type } = request.body
      const existing = await taskStates.find(request.params.id)
      if (!existing) {
        throw notFound()
      }
      if (type !== existing.type) {
        await checkCanLose(existing)
      }
      try {
        const state = await taskStates.update(
          existing.id,
          { name: name.trim(), description: description.trim(), type },
          currentUser(request).id,
        )
        if (!state) {
          throw notFound()
        }
        return state
      } catch (error) {
        throw nameTaken(error)
      }
    },
  )

  app.delete<TaskStateParams>(
    '/api/task-states/:id',
    { schema: { params: taskStateParamsSchema } },
    async (request, reply) => {
      const state = await taskStates.find(request.params.id)
      if (!state) {
        throw notFound()
      }
      await checkCanLose(state)
      try {
        await taskStates.delete(state.id)
      } catch (error) {
        if (error instanceof TaskStateInUseError) {
          throw httpError(409, 'Tasks are in this state.', 'in_use')
        }
        throw error
      }
      return reply.status(204).send()
    },
  )
}
