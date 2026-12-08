import { expect, test } from 'vitest'
import { buildApp } from './app.ts'
import type { Task, TaskRepository } from './tasks/repository.ts'

function memoryRepository(): TaskRepository & { stored: Task[] } {
  const stored: Task[] = []
  return {
    stored,
    async list() {
      return stored.toReversed()
    },
    async create(task) {
      const created = {
        id: `00000000-0000-4000-8000-00000000000${stored.length}`,
        createdAt: new Date('2026-12-08T10:00:00Z'),
        ...task,
      }
      stored.push(created)
      return created
    },
  }
}

function createTask(app: ReturnType<typeof buildApp>, payload: object) {
  return app.inject({ method: 'POST', url: '/api/tasks', payload })
}

test('creates a task and returns it', async () => {
  const app = buildApp({ tasks: memoryRepository() })

  const response = await createTask(app, {
    title: 'Write the report',
    description: 'For the monthly review',
  })

  expect(response.statusCode).toBe(201)
  expect(response.json()).toEqual({
    id: '00000000-0000-4000-8000-000000000000',
    title: 'Write the report',
    description: 'For the monthly review',
    createdAt: '2026-12-08T10:00:00.000Z',
  })
})

test('lists the tasks, newest first', async () => {
  const app = buildApp({ tasks: memoryRepository() })
  await createTask(app, { title: 'First' })
  await createTask(app, { title: 'Second' })

  const response = await app.inject({ method: 'GET', url: '/api/tasks' })

  expect(response.statusCode).toBe(200)
  expect(response.json().map((task: Task) => task.title)).toEqual([
    'Second',
    'First',
  ])
})

test('stores an empty description when none is sent', async () => {
  const tasks = memoryRepository()
  const app = buildApp({ tasks })

  await createTask(app, { title: 'No details' })

  expect(tasks.stored[0].description).toBe('')
})

test('trims the title and the description', async () => {
  const tasks = memoryRepository()
  const app = buildApp({ tasks })

  await createTask(app, { title: '  Tidy  ', description: '  up \n' })

  expect(tasks.stored[0]).toMatchObject({ title: 'Tidy', description: 'up' })
})

test('drops fields that a task does not have', async () => {
  const tasks = memoryRepository()
  const app = buildApp({ tasks })

  const response = await createTask(app, { title: 'Ok', status: 'done' })

  expect(response.statusCode).toBe(201)
  expect(tasks.stored[0]).not.toHaveProperty('status')
})

test.each([
  ['a missing title', { description: 'Only a description' }],
  ['a blank title', { title: '   ' }],
  ['a title that is too long', { title: 'x'.repeat(201) }],
  [
    'a description that is too long',
    { title: 'Ok', description: 'x'.repeat(5001) },
  ],
  ['a title that is not text', { title: { nested: true } }],
])('rejects %s', async (_name, payload) => {
  const tasks = memoryRepository()
  const app = buildApp({ tasks })

  const response = await createTask(app, payload)

  expect(response.statusCode).toBe(400)
  expect(tasks.stored).toEqual([])
})

test('does not send database error details to the client', async () => {
  const app = buildApp({
    tasks: {
      list: () => Promise.reject(new Error('password authentication failed')),
      create: () => Promise.reject(new Error('unused')),
    },
  })

  const response = await app.inject({ method: 'GET', url: '/api/tasks' })

  expect(response.statusCode).toBe(500)
  expect(response.json()).toEqual({ message: 'Internal server error' })
})
