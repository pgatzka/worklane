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
    key: 'P0-1',
    projectId: '00000002-0000-4000-8000-000000000000',
    typeId: '00000003-0000-4000-8000-000000000000',
    stateId: '00000004-0000-4000-8000-000000000000',
    title: 'Write the report',
    description: 'For the monthly review',
    assigneeId: null,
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

test('puts a new task into the start state of the workflow of its type', async () => {
  const api = buildTestApp()
  await addProject(api)
  const [, inProgress, done] = api.taskStates.stored
  const [type] = api.taskTypes.stored
  await api.taskStates.create(
    type.projectId,
    { name: 'Backlog', description: '', type: 'open' },
    null,
  )
  const backlog = api.taskStates.stored[3]
  await api.taskTypes.setWorkflow(
    type.id,
    {
      startStateId: backlog.id,
      stateIds: [backlog.id, inProgress.id, done.id],
      transitions: [],
    },
    null,
  )

  await createTask(api, { title: 'Ok' })

  expect(api.tasks.stored[0].stateId).toBe(backlog.id)
})

test('does not take the state of a new task from the request', async () => {
  const api = buildTestApp()
  await addProject(api)
  const [open, , done] = api.taskStates.stored

  const response = await createTask(api, { title: 'Ok', stateId: done.id })

  expect(response.statusCode).toBe(201)
  expect(api.tasks.stored[0].stateId).toBe(open.id)
})

async function moveTask(api: TestApp, taskId: string, stateId?: string) {
  return api.app.inject({
    method: 'PATCH',
    url: `/api/tasks/${taskId}`,
    payload: { stateId },
    headers: await signedIn(api),
  })
}

test('moves a task along a transition of its workflow', async () => {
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

test('does not move a task when its workflow has no such transition', async () => {
  const api = buildTestApp()
  await createTask(api, { title: 'Ok' })
  const [task] = api.tasks.stored
  const [open, inProgress, done] = api.taskStates.stored
  const [type] = api.taskTypes.stored
  await api.taskTypes.setWorkflow(
    type.id,
    {
      startStateId: open.id,
      stateIds: [open.id, inProgress.id, done.id],
      transitions: [
        { fromStateId: open.id, toStateId: inProgress.id, description: '' },
        { fromStateId: inProgress.id, toStateId: done.id, description: '' },
      ],
    },
    null,
  )

  const response = await moveTask(api, task.id, done.id)

  expect(response.statusCode).toBe(409)
  expect(response.json().code).toBe('not_allowed')
  expect(api.tasks.stored[0].stateId).toBe(open.id)
})

test('does not move a task to the state it is in', async () => {
  const api = buildTestApp()
  await createTask(api, { title: 'Ok' })
  const [task] = api.tasks.stored

  const response = await moveTask(api, task.id, task.stateId)

  expect(response.statusCode).toBe(409)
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
      update: () => Promise.reject(new Error('unused')),
      delete: () => Promise.reject(new Error('unused')),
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

test('returns a task with who created and last changed it', async () => {
  const api = buildTestApp()
  await createTask(api, { title: 'Write the report' })
  const [task] = api.tasks.stored
  const [creator] = api.users.stored

  const response = await api.app.inject({
    method: 'GET',
    url: `/api/tasks/${task.id}`,
    headers: await signedIn(api),
  })

  expect(response.statusCode).toBe(200)
  expect(response.json()).toMatchObject({
    id: task.id,
    title: 'Write the report',
    createdAt: '2026-12-08T10:00:00.000Z',
    createdBy: { id: creator.id, username: creator.username },
    updatedAt: '2026-12-08T10:00:00.000Z',
    updatedBy: { id: creator.id, username: creator.username },
  })
})

test('answers 404 when a task that does not exist is asked for', async () => {
  const api = buildTestApp()

  const response = await api.app.inject({
    method: 'GET',
    url: `/api/tasks/${UNKNOWN_ID}`,
    headers: await signedIn(api),
  })

  expect(response.statusCode).toBe(404)
})

async function changeTask(api: TestApp, taskId: string, payload: object) {
  return api.app.inject({
    method: 'PATCH',
    url: `/api/tasks/${taskId}`,
    payload,
    headers: await signedIn(api),
  })
}

test('changes the title and the description of a task', async () => {
  const api = buildTestApp()
  await createTask(api, { title: 'Old', description: 'Before' })
  const [task] = api.tasks.stored

  const response = await changeTask(api, task.id, {
    title: '  New  ',
    description: '  After  ',
  })

  expect(response.statusCode).toBe(200)
  const editor = api.users.stored[1]
  expect(response.json()).toMatchObject({
    title: 'New',
    description: 'After',
    stateId: task.stateId,
    updatedBy: { id: editor.id, username: editor.username },
  })
  expect(api.tasks.stored[0]).toMatchObject({
    title: 'New',
    description: 'After',
    updatedBy: editor.id,
  })
})

test.each([
  ['an empty title', { title: '   ' }],
  ['no fields', {}],
  ['a type together with a state', 'both'],
])('does not change a task with %s', async (_name, payload) => {
  const api = buildTestApp()
  await createTask(api, { title: 'Old' })
  const [task] = api.tasks.stored

  const response = await changeTask(
    api,
    task.id,
    payload === 'both'
      ? { typeId: task.typeId, stateId: task.stateId }
      : payload,
  )

  expect(response.statusCode).toBe(400)
  expect(api.tasks.stored[0].title).toBe('Old')
})

test('gives a task another type and the start state of its workflow', async () => {
  const api = buildTestApp()
  await createTask(api, { title: 'Ok' })
  const [task] = api.tasks.stored
  const [open, inProgress] = api.taskStates.stored
  const bug = await api.taskTypes.create(
    task.projectId,
    { name: 'Bug', description: '', color: 'red', icon: 'bug' },
    null,
  )
  await api.taskTypes.setWorkflow(
    bug.id,
    { startStateId: inProgress.id, stateIds: [inProgress.id], transitions: [] },
    null,
  )
  expect(task.stateId).toBe(open.id)

  const response = await changeTask(api, task.id, { typeId: bug.id })

  expect(response.statusCode).toBe(200)
  expect(api.tasks.stored[0]).toMatchObject({
    typeId: bug.id,
    stateId: inProgress.id,
  })
})

test('does not give a task a type of another project', async () => {
  const api = buildTestApp()
  await createTask(api, { title: 'Ok' })
  const [task] = api.tasks.stored
  const other = await addProject(api, 'App')
  const typeOfOther = api.taskTypes.stored.find(
    (each) => each.projectId === other.id,
  )

  const response = await changeTask(api, task.id, { typeId: typeOfOther?.id })

  expect(response.statusCode).toBe(400)
  expect(response.json().code).toBe('unknown_type')
  expect(api.tasks.stored[0].typeId).toBe(task.typeId)
})

test('deletes a task', async () => {
  const api = buildTestApp()
  await createTask(api, { title: 'Ok' })
  const headers = await signedIn(api)
  const url = `/api/tasks/${api.tasks.stored[0].id}`

  const response = await api.app.inject({ method: 'DELETE', url, headers })

  expect(response.statusCode).toBe(204)
  expect(api.tasks.stored).toHaveLength(0)
  const again = await api.app.inject({ method: 'DELETE', url, headers })
  expect(again.statusCode).toBe(404)
})

test('numbers the tasks of each project on their own', async () => {
  const api = buildTestApp()
  const website = await addProject(api, 'Website')
  const other = await addProject(api, 'App')

  await createTask(api, { title: 'One' })
  await createTask(api, { title: 'Two' })
  await createTask(api, { title: 'Other', projectId: other.id })

  expect(api.tasks.stored.map((task) => task.key)).toEqual([
    `${website.key}-1`,
    `${website.key}-2`,
    `${other.key}-1`,
  ])
})

test('does not give the number of a deleted task to a new one', async () => {
  const api = buildTestApp()
  await createTask(api, { title: 'One' })
  await createTask(api, { title: 'Two' })
  await api.app.inject({
    method: 'DELETE',
    url: `/api/tasks/${api.tasks.stored[1].id}`,
    headers: await signedIn(api),
  })

  const response = await createTask(api, { title: 'Three' })

  expect(response.json().key).toBe('P0-3')
})

test('keeps the key of a task that changes', async () => {
  const api = buildTestApp()
  await createTask(api, { title: 'Old' })

  const response = await changeTask(api, api.tasks.stored[0].id, {
    title: 'New',
  })

  expect(response.json().key).toBe('P0-1')
})

test('assigns a task to a user and to nobody again', async () => {
  const api = buildTestApp()
  await createTask(api, { title: 'Ok' })
  const [task] = api.tasks.stored
  const [creator] = api.users.stored
  expect(task.assigneeId).toBeNull()

  const assigned = await changeTask(api, task.id, { assigneeId: creator.id })

  expect(assigned.statusCode).toBe(200)
  expect(assigned.json().assigneeId).toBe(creator.id)
  expect(api.tasks.stored[0].assigneeId).toBe(creator.id)

  const unassigned = await changeTask(api, task.id, { assigneeId: null })

  expect(unassigned.statusCode).toBe(200)
  expect(unassigned.json().assigneeId).toBeNull()
  expect(api.tasks.stored[0].assigneeId).toBeNull()
})

test.each([
  ['a user that does not exist', false],
  ['an account that is not active', true],
])('does not assign a task to %s', async (_name, inactive) => {
  const api = buildTestApp()
  await createTask(api, { title: 'Ok' })
  const [task] = api.tasks.stored
  const [creator] = api.users.stored
  if (inactive) {
    await api.users.setActive(creator.id, false, creator.id)
  }

  const response = await changeTask(api, task.id, {
    assigneeId: inactive ? creator.id : UNKNOWN_ID,
  })

  expect(response.statusCode).toBe(400)
  expect(response.json().code).toBe('unknown_assignee')
  expect(api.tasks.stored[0].assigneeId).toBeNull()
})

test('does not take the assignee of a new task from the request', async () => {
  const api = buildTestApp()

  const response = await createTask(api, {
    title: 'Ok',
    assigneeId: UNKNOWN_ID,
  })

  expect(response.statusCode).toBe(201)
  expect(response.json().assigneeId).toBeNull()
})

test('lists every account for assigning, without what is private', async () => {
  const api = buildTestApp()
  const headers = await signedIn(api)
  const [user] = api.users.stored

  const response = await api.app.inject({
    method: 'GET',
    url: '/api/assignees',
    headers,
  })

  expect(response.json()).toEqual([
    {
      id: user.id,
      username: user.username,
      active: true,
      avatarIcon: 'user',
      avatarColor: 'blue',
    },
  ])
})
