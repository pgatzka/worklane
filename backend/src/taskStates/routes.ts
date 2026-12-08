import type { FastifyInstance } from 'fastify'
import { currentUser, httpError } from '../auth/routes.ts'
import { TASK_STATE_NAME_MAX_LENGTH, TASK_STATE_TYPES } from '../db/schema.ts'
import type { ProjectRepository } from '../projects/repository.ts'
import { TaskStateInUseError, TaskStateNameTakenError } from './repository.ts'
import type {
  TaskState,
  TaskStateInput,
  TaskStateRepository,
} from './repository.ts'

const taskStateSchema = {
  type: 'object',
  required: ['id', 'projectId', 'name', 'type', 'isDefault', 'taskCount'],
  properties: {
    id: { type: 'string' },
    projectId: { type: 'string' },
    name: { type: 'string' },
    type: { type: 'string', enum: TASK_STATE_TYPES },
    // Whether new tasks of the project get this state.
    isDefault: { type: 'boolean' },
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
  projects: ProjectRepository,
) {
  // Every project keeps a default state of the type open and at least
  // one state of the type done, and with them at least two states. This
  // throws when the project would lose one of them with `state` gone or
  // no longer of its type.
  async function checkCanLose(state: TaskState) {
    if (state.isDefault) {
      throw httpError(
        409,
        'New tasks get this state. Make another open state the default first.',
        'is_default',
      )
    }
    if (state.type === 'done') {
      const others = await taskStates.list(state.projectId)
      if (!others.some((s) => s.type === 'done' && s.id !== state.id)) {
        throw httpError(
          409,
          'A project needs at least one state of the type done.',
          'last_done',
        )
      }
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
      const { projectId, name, type } = request.body
      if (!(await projects.find(projectId, user.id))) {
        throw httpError(400, 'There is no such project.', 'unknown_project')
      }
      try {
        const state = await taskStates.create(
          projectId,
          { name: name.trim(), type },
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
      const { name, type } = request.body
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
          { name: name.trim(), type },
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

  // New tasks of the project get this state from now on.
  app.post<TaskStateParams>(
    '/api/task-states/:id/make-default',
    {
      schema: {
        params: taskStateParamsSchema,
        response: { 200: taskStateSchema },
      },
    },
    async (request) => {
      const state = await taskStates.find(request.params.id)
      if (!state) {
        throw notFound()
      }
      if (state.type !== 'open') {
        throw httpError(
          409,
          'Only a state of the type open can be the default.',
          'not_open',
        )
      }
      await taskStates.setDefault(state.id, currentUser(request).id)
      return { ...state, isDefault: true }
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
