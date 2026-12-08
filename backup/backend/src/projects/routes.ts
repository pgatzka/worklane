import type { FastifyInstance } from 'fastify'
import { currentUser, httpError } from '../auth/routes.ts'
import {
  DESCRIPTION_MAX_LENGTH,
  PROJECT_KEY_MAX_LENGTH,
  PROJECT_KEY_PATTERN,
  PROJECT_NAME_MAX_LENGTH,
} from '../db/schema.ts'
import { ProjectKeyTakenError, ProjectNameTakenError } from './repository.ts'
import type { NewProject, ProjectRepository } from './repository.ts'

const projectSchema = {
  type: 'object',
  required: ['id', 'key', 'name', 'description', 'favorite', 'createdAt'],
  properties: {
    id: { type: 'string' },
    key: { type: 'string' },
    name: { type: 'string' },
    description: { type: 'string' },
    // Whether the signed-in account has marked it; each account has its own.
    favorite: { type: 'boolean' },
    createdAt: { type: 'string', format: 'date-time' },
  },
} as const

const newProjectSchema = {
  type: 'object',
  required: ['key', 'name'],
  additionalProperties: false,
  properties: {
    key: {
      type: 'string',
      maxLength: PROJECT_KEY_MAX_LENGTH,
      pattern: PROJECT_KEY_PATTERN,
    },
    // \S: at least one character that is not whitespace.
    name: {
      type: 'string',
      maxLength: PROJECT_NAME_MAX_LENGTH,
      pattern: '\\S',
    },
    description: {
      type: 'string',
      maxLength: DESCRIPTION_MAX_LENGTH,
      default: '',
    },
  },
} as const

const changedProjectSchema = {
  type: 'object',
  required: ['description'],
  additionalProperties: false,
  properties: {
    description: { type: 'string', maxLength: DESCRIPTION_MAX_LENGTH },
  },
} as const

const projectParamsSchema = {
  type: 'object',
  required: ['id'],
  properties: { id: { type: 'string', format: 'uuid' } },
} as const

type ProjectParams = { Params: { id: string } }

export function registerProjectRoutes(
  app: FastifyInstance,
  projects: ProjectRepository,
) {
  app.get(
    '/api/projects',
    { schema: { response: { 200: { type: 'array', items: projectSchema } } } },
    (request) => projects.list(currentUser(request).id),
  )

  app.post<{ Body: NewProject }>(
    '/api/projects',
    { schema: { body: newProjectSchema, response: { 201: projectSchema } } },
    async (request, reply) => {
      try {
        const project = await projects.create(
          {
            key: request.body.key,
            name: request.body.name.trim(),
            description: request.body.description.trim(),
          },
          currentUser(request).id,
        )
        return await reply.status(201).send(project)
      } catch (error) {
        if (error instanceof ProjectKeyTakenError) {
          throw httpError(409, 'This key is taken.', 'key_taken')
        }
        if (error instanceof ProjectNameTakenError) {
          throw httpError(409, 'This name is taken.', 'name_taken')
        }
        throw error
      }
    },
  )

  app.patch<ProjectParams & { Body: { description: string } }>(
    '/api/projects/:id',
    {
      schema: {
        params: projectParamsSchema,
        body: changedProjectSchema,
        response: { 200: projectSchema },
      },
    },
    async (request) => {
      const userId = currentUser(request).id
      const project = await projects.find(request.params.id, userId)
      if (!project) {
        throw httpError(404, 'There is no such project.')
      }
      const description = request.body.description.trim()
      await projects.setDescription(project.id, description, userId)
      return { ...project, description }
    },
  )

  for (const [action, favorite] of [
    ['favorite', true],
    ['unfavorite', false],
  ] as const) {
    app.post<ProjectParams>(
      `/api/projects/:id/${action}`,
      {
        schema: {
          params: projectParamsSchema,
          response: { 200: projectSchema },
        },
      },
      async (request) => {
        const userId = currentUser(request).id
        const project = await projects.find(request.params.id, userId)
        if (!project) {
          throw httpError(404, 'There is no such project.')
        }
        await projects.setFavorite(project.id, userId, favorite)
        return { ...project, favorite }
      },
    )
  }
}
