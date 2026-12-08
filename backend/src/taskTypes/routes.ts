import type { FastifyInstance } from 'fastify'
import { currentUser, httpError } from '../auth/routes.ts'
import {
  TASK_TYPE_COLORS,
  TASK_TYPE_ICONS,
  TASK_TYPE_NAME_MAX_LENGTH,
} from '../db/schema.ts'
import type { ProjectRepository } from '../projects/repository.ts'
import { TaskTypeInUseError, TaskTypeNameTakenError } from './repository.ts'
import type { TaskTypeInput, TaskTypeRepository } from './repository.ts'

const taskTypeSchema = {
  type: 'object',
  required: ['id', 'projectId', 'name', 'color', 'icon', 'taskCount'],
  properties: {
    id: { type: 'string' },
    projectId: { type: 'string' },
    name: { type: 'string' },
    color: { type: 'string', enum: TASK_TYPE_COLORS },
    icon: { type: 'string', enum: TASK_TYPE_ICONS },
    // How many tasks have the type; it can be deleted when this is 0.
    taskCount: { type: 'integer' },
  },
} as const

const inputProperties = {
  // \S: at least one character that is not whitespace.
  name: {
    type: 'string',
    maxLength: TASK_TYPE_NAME_MAX_LENGTH,
    pattern: '\\S',
  },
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
      const { projectId, name, color, icon } = request.body
      if (!(await projects.find(projectId, user.id))) {
        throw httpError(400, 'There is no such project.', 'unknown_project')
      }
      try {
        const type = await taskTypes.create(
          projectId,
          { name: name.trim(), color, icon },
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
      const { name, color, icon } = request.body
      try {
        const type = await taskTypes.update(
          request.params.id,
          { name: name.trim(), color, icon },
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
