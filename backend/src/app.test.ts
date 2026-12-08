import { expect, test } from 'vitest'
import type { Task } from './tasks/repository.ts'
import { addProject, buildTestApp, signedIn } from './testing.ts'

type TestApp = ReturnType<typeof buildTestApp>

const UNKNOWN_ID = '99999999-0000-4000-8000-000000000000'

// Puts the task into the first project, which is added when there is none,
// unless the payload names a project itself. The task gets the starter
// type of its project unless the payload names a type.
async function createTask(
  api: TestApp,
  payload: { projectId?: string; [field: string]: unknown },
) {
  const headers = await signedIn(api)
  const [project = await addProject(api)] = api.projects.stored
  const projectId = payload.projectId ?? project.id
  const type =
    api.taskTypes.stored.find((each) => each.projectId === projectId) ??
    api.taskTypes.stored[0]
  return api.app.inject({
    method: 'POST',
    url: '/api/tasks',
    payload: { projectId: project.id, typeId: type.id, ...payload },
    headers,
  })
}

test('creates a task and returns it', async () => {
  const api = buildTestApp()

  const response = await createTask(api, {
    title: 'Write the report',
    description: 'For the monthly review',
  })

  expect(response.statusCode).toBe(201)
  expect(response.json()).toEqual({
    id: '00000000-0000-4000-8000-000000000000',
    projectId: '00000002-0000-4000-8000-000000000000',
    typeId: '00000003-0000-4000-8000-000000000000',
    stateId: '00000004-0000-4000-8000-000000000000',
    title: 'Write the report',
    description: 'For the monthly review',
    createdAt: '2026-12-08T10:00:00.000Z',
  })
})

test('records who created a task', async () => {
  const api = buildTestApp()

  await createTask(api, { title: 'Mine' })

  expect(api.tasks.stored[0]).toMatchObject({
    createdBy: api.users.stored[0].id,
    updatedBy: api.users.stored[0].id,
  })
})

test('lists the tasks, newest first', async () => {
  const api = buildTestApp()
  await createTask(api, { title: 'First' })
  await createTask(api, { title: 'Second' })

  const response = await api.app.inject({
    method: 'GET',
    url: '/api/tasks',
    headers: await signedIn(api),
  })

  expect(response.statusCode).toBe(200)
  expect(response.json().map((task: Task) => task.title)).toEqual([
    'Second',
    'First',
  ])
})

test('lists only the tasks of a project when one is asked for', async () => {
  const api = buildTestApp()
  const website = await addProject(api, 'Website')
  const app = await addProject(api, 'App')
  await createTask(api, { title: 'Fix the footer', projectId: website.id })
  await createTask(api, { title: 'Ship the beta', projectId: app.id })

  const response = await api.app.inject({
    method: 'GET',
    url: `/api/tasks?projectId=${app.id}`,
    headers: await signedIn(api),
  })

  expect(response.json().map((task: Task) => task.title)).toEqual([
    'Ship the beta',
  ])
})

test('stores an empty description when none is sent', async () => {
  const api = buildTestApp()
  const { tasks } = api

  await createTask(api, { title: 'No details' })

  expect(tasks.stored[0].description).toBe('')
})

test('trims the title and the description', async () => {
  const api = buildTestApp()
  const { tasks } = api

  await createTask(api, { title: '  Tidy  ', description: '  up \n' })

  expect(tasks.stored[0]).toMatchObject({ title: 'Tidy', description: 'up' })
})

test('drops fields that a task does not have', async () => {
  const api = buildTestApp()
  const { tasks } = api

  const response = await createTask(api, { title: 'Ok', status: 'done' })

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
  ['a missing project', { title: 'Ok', projectId: undefined }],
  ['a project that does not exist', { title: 'Ok', projectId: UNKNOWN_ID }],
  ['a project id that is not an id', { title: 'Ok', projectId: 'website' }],
  ['a missing type', { title: 'Ok', typeId: undefined }],
  ['a type that does not exist', { title: 'Ok', typeId: UNKNOWN_ID }],
  ['a state that does not exist', { title: 'Ok', stateId: UNKNOWN_ID }],
])('rejects %s', async (_name, payload) => {
  const api = buildTestApp()
  const { tasks } = api

  const response = await createTask(api, payload)

  expect(response.statusCode).toBe(400)
  expect(tasks.stored).toEqual([])
})

test('rejects a type of another project', async () => {
  const api = buildTestApp()
  const website = await addProject(api, 'Website')
  await addProject(api, 'App')
  const [, typeOfApp] = api.taskTypes.stored

  const response = await createTask(api, {
    title: 'Ok',
    projectId: website.id,
    typeId: typeOfApp.id,
  })

  expect(response.statusCode).toBe(400)
  expect(response.json().code).toBe('unknown_type')
  expect(api.tasks.stored).toEqual([])
})

test('puts a new task into the default state of its project', async () => {
  const api = buildTestApp()

  await createTask(api, { title: 'Ok' })

  const state = api.taskStates.stored.find((each) => each.isDefault)
  expect(state).toMatchObject({ name: 'Open', type: 'open' })
  expect(api.tasks.stored[0].stateId).toBe(state?.id)
})

test('puts a new task into the state that is asked for', async () => {
  const api = buildTestApp()
  await addProject(api)
  const done = api.taskStates.stored.find((each) => each.type === 'done')

  const response = await createTask(api, { title: 'Ok', stateId: done?.id })

  expect(response.statusCode).toBe(201)
  expect(api.tasks.stored[0].stateId).toBe(done?.id)
})

test('rejects a state of another project', async () => {
  const api = buildTestApp()
  const website = await addProject(api, 'Website')
  const app = await addProject(api, 'App')
  const stateOfApp = api.taskStates.stored.find(
    (each) => each.projectId === app.id,
  )

  const response = await createTask(api, {
    title: 'Ok',
    projectId: website.id,
    stateId: stateOfApp?.id,
  })

  expect(response.statusCode).toBe(400)
  expect(response.json().code).toBe('unknown_state')
  expect(api.tasks.stored).toEqual([])
})

async function moveTask(api: TestApp, taskId: string, stateId?: string) {
  return api.app.inject({
    method: 'PATCH',
    url: `/api/tasks/${taskId}`,
    payload: { stateId },
    headers: await signedIn(api),
  })
}

test('moves a task to another state of its project', async () => {
  const api = buildTestApp()
  await createTask(api, { title: 'Ok' })
  const [task] = api.tasks.stored
  const done = api.taskStates.stored.find((each) => each.type === 'done')

  const response = await moveTask(api, task.id, done?.id)

  expect(response.statusCode).toBe(200)
  expect(response.json()).toMatchObject({ id: task.id, stateId: done?.id })
  expect(api.tasks.stored[0]).toMatchObject({
    stateId: done?.id,
    updatedBy: api.users.stored[1].id,
  })
})

test('does not move a task to a state of another project', async () => {
  const api = buildTestApp()
  await createTask(api, { title: 'Ok' })
  const [task] = api.tasks.stored
  const other = await addProject(api, 'App')
  const stateOfOther = api.taskStates.stored.find(
    (each) => each.projectId === other.id,
  )

  const response = await moveTask(api, task.id, stateOfOther?.id)

  expect(response.statusCode).toBe(400)
  expect(response.json().code).toBe('unknown_state')
  expect(api.tasks.stored[0].stateId).toBe(task.stateId)
})

test.each([
  ['a state that does not exist', UNKNOWN_ID],
  ['a missing state', undefined],
])('does not move a task to %s', async (_name, stateId) => {
  const api = buildTestApp()
  await createTask(api, { title: 'Ok' })

  const response = await moveTask(api, api.tasks.stored[0].id, stateId)

  expect(response.statusCode).toBe(400)
})

test('answers 404 when a task that does not exist is moved', async () => {
  const api = buildTestApp()
  await addProject(api)

  const response = await moveTask(api, UNKNOWN_ID, api.taskStates.stored[0].id)

  expect(response.statusCode).toBe(404)
})

test('does not send database error details to the client', async () => {
  const api = buildTestApp({
    tasks: {
      list: () => Promise.reject(new Error('password authentication failed')),
      create: () => Promise.reject(new Error('unused')),
      find: () => Promise.reject(new Error('unused')),
      setState: () => Promise.reject(new Error('unused')),
    },
  })

  const response = await api.app.inject({
    method: 'GET',
    url: '/api/tasks',
    headers: await signedIn(api),
  })

  expect(response.statusCode).toBe(500)
  expect(response.json()).toEqual({ message: 'Internal server error' })
})
