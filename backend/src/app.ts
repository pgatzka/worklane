import Fastify from 'fastify'
import type { FastifyServerOptions } from 'fastify'
import { currentUser, httpError, registerAuth } from './auth/routes.ts'
import type { SessionRepository } from './auth/sessionRepository.ts'
import { DESCRIPTION_MAX_LENGTH, TITLE_MAX_LENGTH } from './db/schema.ts'
import type { ProjectRepository } from './projects/repository.ts'
import { registerProjectRoutes } from './projects/routes.ts'
import type { NewTask, TaskRepository } from './tasks/repository.ts'
import type { UserRepository } from './users/repository.ts'
import { registerUserRoutes } from './users/routes.ts'

type AppOptions = {
  projects: ProjectRepository
  tasks: TaskRepository
  users: UserRepository
  sessions: SessionRepository
  logger?: FastifyServerOptions['logger']
}

const taskSchema = {
  type: 'object',
  required: ['id', 'projectId', 'title', 'description', 'createdAt'],
  properties: {
    id: { type: 'string' },
    projectId: { type: 'string' },
    title: { type: 'string' },
    description: { type: 'string' },
    createdAt: { type: 'string', format: 'date-time' },
  },
} as const

const newTaskSchema = {
  type: 'object',
  required: ['projectId', 'title'],
  additionalProperties: false,
  properties: {
    projectId: { type: 'string', format: 'uuid' },
    // \S: at least one character that is not whitespace.
    title: { type: 'string', maxLength: TITLE_MAX_LENGTH, pattern: '\\S' },
    description: {
      type: 'string',
      maxLength: DESCRIPTION_MAX_LENGTH,
      default: '',
    },
  },
} as const

const taskQuerySchema = {
  type: 'object',
  properties: { projectId: { type: 'string', format: 'uuid' } },
} as const

export function buildApp({
  projects,
  tasks,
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

  app.post<{ Body: NewTask }>(
    '/api/tasks',
    { schema: { body: newTaskSchema, response: { 201: taskSchema } } },
    async (request, reply) => {
      const user = currentUser(request)
      if (!(await projects.find(request.body.projectId, user.id))) {
        throw httpError(400, 'There is no such project.', 'unknown_project')
      }
      const task = await tasks.create(
        {
          projectId: request.body.projectId,
          title: request.body.title.trim(),
          description: request.body.description.trim(),
        },
        user.id,
      )
      return reply.status(201).send(task)
    },
  )

  return app
}
