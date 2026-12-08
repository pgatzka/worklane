import Fastify from 'fastify'
import type { FastifyServerOptions } from 'fastify'
import { currentUser, httpError, registerAuth } from './auth/routes.ts'
import type { SessionRepository } from './auth/sessionRepository.ts'
import { DESCRIPTION_MAX_LENGTH, TITLE_MAX_LENGTH } from './db/schema.ts'
import type { ProjectRepository } from './projects/repository.ts'
import { registerProjectRoutes } from './projects/routes.ts'
import type { Task, TaskChanges, TaskRepository } from './tasks/repository.ts'
import type { TaskStateRepository } from './taskStates/repository.ts'
import { registerTaskStateRoutes } from './taskStates/routes.ts'
import type { TaskTypeRepository } from './taskTypes/repository.ts'
import { registerTaskTypeRoutes } from './taskTypes/routes.ts'
import type { UserRepository } from './users/repository.ts'
import { registerUserRoutes } from './users/routes.ts'

type AppOptions = {
  projects: ProjectRepository
  tasks: TaskRepository
  taskStates: TaskStateRepository
  taskTypes: TaskTypeRepository
  users: UserRepository
  sessions: SessionRepository
  logger?: FastifyServerOptions['logger']
}

const taskSchema = {
  type: 'object',
  required: [
    'id',
    'key',
    'projectId',
    'typeId',
    'stateId',
    'title',
    'description',
    'assigneeId',
    'createdAt',
  ],
  properties: {
    id: { type: 'string' },
    // The key of the project, a hyphen and a number, such as WEB-12.
    key: { type: 'string' },
    projectId: { type: 'string' },
    typeId: { type: 'string' },
    stateId: { type: 'string' },
    title: { type: 'string' },
    description: { type: 'string' },
    // The user the task is assigned to; null when it is nobody.
    assigneeId: { type: 'string', nullable: true },
    createdAt: { type: 'string', format: 'date-time' },
  },
} as const

// A user as the picker of an assignee shows them.
const assigneeSchema = {
  type: 'object',
  required: ['id', 'username', 'active', 'avatarIcon', 'avatarColor'],
  properties: {
    id: { type: 'string' },
    username: { type: 'string' },
    // false: the account cannot sign in, and gets no further tasks.
    active: { type: 'boolean' },
    avatarIcon: { type: 'string' },
    avatarColor: { type: 'string' },
  },
} as const

const newTaskSchema = {
  type: 'object',
  required: ['projectId', 'typeId', 'title'],
  additionalProperties: false,
  properties: {
    projectId: { type: 'string', format: 'uuid' },
    typeId: { type: 'string', format: 'uuid' },
    // \S: at least one character that is not whitespace.
    title: { type: 'string', maxLength: TITLE_MAX_LENGTH, pattern: '\\S' },
    description: {
      type: 'string',
      maxLength: DESCRIPTION_MAX_LENGTH,
      default: '',
    },
  },
} as const

type NewTaskBody = {
  projectId: string
  typeId: string
  title: string
  description: string
}

// Who created or last changed a task; null when the system did.
const personSchema = {
  type: 'object',
  nullable: true,
  required: ['id', 'username'],
  properties: { id: { type: 'string' }, username: { type: 'string' } },
} as const

// One task with everything its own page shows.
const taskDetailSchema = {
  type: 'object',
  required: [...taskSchema.required, 'createdBy', 'updatedAt', 'updatedBy'],
  properties: {
    ...taskSchema.properties,
    createdBy: personSchema,
    updatedAt: { type: 'string', format: 'date-time' },
    updatedBy: personSchema,
  },
} as const

// Any of the fields, but at least one. A new type puts the task into the
// start state of its workflow, so it cannot come with a state.
const changedTaskSchema = {
  type: 'object',
  additionalProperties: false,
  minProperties: 1,
  not: { required: ['typeId', 'stateId'] },
  properties: {
    typeId: { type: 'string', format: 'uuid' },
    stateId: { type: 'string', format: 'uuid' },
    title: newTaskSchema.properties.title,
    description: { type: 'string', maxLength: DESCRIPTION_MAX_LENGTH },
    // null: the task is assigned to nobody.
    assigneeId: { type: 'string', format: 'uuid', nullable: true },
  },
} as const

type ChangedTaskBody = {
  assigneeId?: string | null
  typeId?: string
  stateId?: string
  title?: string
  description?: string
}

const taskParamsSchema = {
  type: 'object',
  required: ['id'],
  properties: { id: { type: 'string', format: 'uuid' } },
} as const

const taskQuerySchema = {
  type: 'object',
  properties: { projectId: { type: 'string', format: 'uuid' } },
} as const

export function buildApp({
  projects,
  tasks,
  taskStates,
  taskTypes,
  users,
  sessions,
  logger = false,
}: AppOptions) {
  const app = Fastify({ logger, bodyLimit: 64 * 1024 })

  // Fastify's default handler sends the error message to the client. For
  // server errors that could be a database message, so log it and send a
  // fixed text instead.
  app.setErrorHandler<Error & { statusCode?: number; code?: string }>(
    (error, request, reply) => {
      const statusCode = error.statusCode ?? 500
      if (statusCode >= 500) {
        request.log.error(error)
        return reply.status(500).send({ message: 'Internal server error' })
      }
      return reply
        .status(statusCode)
        .send({ message: error.message, code: error.code })
    },
  )

  // Every route below needs a signed-in account unless it says otherwise;
  // see Access in ./auth/routes.ts.
  registerAuth(app, { users, sessions })
  registerUserRoutes(app, users, sessions)
  registerProjectRoutes(app, projects)
  registerTaskTypeRoutes(app, taskTypes, taskStates, projects)
  registerTaskStateRoutes(app, taskStates, taskTypes, projects)

  // Every account, for assigning tasks: those that are active can get
  // one, the others may still have some.
  app.get(
    '/api/assignees',
    { schema: { response: { 200: { type: 'array', items: assigneeSchema } } } },
    () => users.list(),
  )

  // All tasks, or with ?projectId= the tasks of one project.
  app.get<{ Querystring: { projectId?: string } }>(
    '/api/tasks',
    {
      schema: {
        querystring: taskQuerySchema,
        response: { 200: { type: 'array', items: taskSchema } },
      },
    },
    (request) => tasks.list(request.query.projectId),
  )

  // The task starts in the start state of the workflow of its type, and
  // gets the next key of its project.
  app.post<{ Body: NewTaskBody }>(
    '/api/tasks',
    { schema: { body: newTaskSchema, response: { 201: taskSchema } } },
    async (request, reply) => {
      const user = currentUser(request)
      if (!(await projects.find(request.body.projectId, user.id))) {
        throw httpError(400, 'There is no such project.', 'unknown_project')
      }
      const type = await taskTypes.find(request.body.typeId)
      if (!type || type.projectId !== request.body.projectId) {
        throw httpError(
          400,
          'The project has no such task type.',
          'unknown_type',
        )
      }
      const task = await tasks.create(
        {
          projectId: request.body.projectId,
          typeId: type.id,
          stateId: type.workflow.startStateId,
          title: request.body.title.trim(),
          description: request.body.description.trim(),
        },
        user.id,
      )
      return reply.status(201).send(task)
    },
  )

  // The account with the id, as the task page names it.
  async function person(userId: string | null) {
    const user = userId === null ? undefined : await users.find(userId)
    return user ? { id: user.id, username: user.username } : null
  }

  async function detailed(task: Task) {
    const [createdBy, updatedBy] = await Promise.all([
      person(task.createdBy),
      person(task.updatedBy),
    ])
    return { ...task, createdBy, updatedBy }
  }

  app.get<{ Params: { id: string } }>(
    '/api/tasks/:id',
    {
      schema: {
        params: taskParamsSchema,
        response: { 200: taskDetailSchema },
      },
    },
    async (request) => {
      const task = await tasks.find(request.params.id)
      if (!task) {
        throw httpError(404, 'There is no such task.')
      }
      return detailed(task)
    },
  )

  // Changes the title, the description, the assignee, the type or the
  // state of a task. Only an active account can get a task.
  // The state only changes along a transition of the workflow of the type,
  // and a task that gets another type starts in the start state of its
  // workflow.
  app.patch<{ Params: { id: string }; Body: ChangedTaskBody }>(
    '/api/tasks/:id',
    {
      schema: {
        params: taskParamsSchema,
        body: changedTaskSchema,
        response: { 200: taskDetailSchema },
      },
    },
    async (request) => {
      const task = await tasks.find(request.params.id)
      if (!task) {
        throw httpError(404, 'There is no such task.')
      }
      const { typeId, stateId, title, description, assigneeId } = request.body
      const changes: TaskChanges = {}
      if (assigneeId !== undefined && assigneeId !== task.assigneeId) {
        if (assigneeId !== null && !(await users.find(assigneeId))?.active) {
          throw httpError(
            400,
            'There is no such active account.',
            'unknown_assignee',
          )
        }
        changes.assigneeId = assigneeId
      }
      if (title !== undefined) {
        changes.title = title.trim()
      }
      if (description !== undefined) {
        changes.description = description.trim()
      }
      if (typeId !== undefined && typeId !== task.typeId) {
        const type = await taskTypes.find(typeId)
        if (!type || type.projectId !== task.projectId) {
          throw httpError(
            400,
            'The project has no such task type.',
            'unknown_type',
          )
        }
        changes.typeId = type.id
        changes.stateId = type.workflow.startStateId
      }
      if (stateId !== undefined) {
        const state = await taskStates.find(stateId)
        if (!state || state.projectId !== task.projectId) {
          throw httpError(
            400,
            'The project has no such task state.',
            'unknown_state',
          )
        }
        const type = await taskTypes.find(task.typeId)
        const allowed = type?.workflow.transitions.some(
          (transition) =>
            transition.fromStateId === task.stateId &&
            transition.toStateId === stateId,
        )
        if (!allowed) {
          throw httpError(
            409,
            'The workflow of the task type does not allow this move.',
            'not_allowed',
          )
        }
        changes.stateId = stateId
      }
      const changed = await tasks.update(
        task.id,
        changes,
        currentUser(request).id,
      )
      if (!changed) {
        throw httpError(404, 'There is no such task.')
      }
      return detailed(changed)
    },
  )

  app.delete<{ Params: { id: string } }>(
    '/api/tasks/:id',
    { schema: { params: taskParamsSchema } },
    async (request, reply) => {
      if (!(await tasks.find(request.params.id))) {
        throw httpError(404, 'There is no such task.')
      }
      await tasks.delete(request.params.id)
      return reply.status(204).send()
    },
  )

  return app
}
