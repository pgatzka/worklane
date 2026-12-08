import { expect, test } from 'vitest'
import { addProject, buildTestApp, signedIn } from '../testing.ts'
import type { TaskState } from './repository.ts'

type TestApp = ReturnType<typeof buildTestApp>

const UNKNOWN_ID = '99999999-0000-4000-8000-000000000000'
const review = { name: 'In review', type: 'in_progress' }

// Adds the state to the first project, which is added when there is none,
// unless the payload names a project itself.
async function createState(api: TestApp, payload: object) {
  const headers = await signedIn(api)
  const [project = await addProject(api)] = api.projects.stored
  return api.app.inject({
    method: 'POST',
    url: '/api/task-states',
    payload: { projectId: project.id, ...payload },
    headers,
  })
}

async function changeState(api: TestApp, id: string, payload: object) {
  return api.app.inject({
    method: 'PATCH',
    url: `/api/task-states/${id}`,
    payload,
    headers: await signedIn(api),
  })
}

async function deleteState(api: TestApp, id: string) {
  return api.app.inject({
    method: 'DELETE',
    url: `/api/task-states/${id}`,
    headers: await signedIn(api),
  })
}

async function listStates(api: TestApp, query = '') {
  const response = await api.app.inject({
    method: 'GET',
    url: `/api/task-states${query}`,
    headers: await signedIn(api),
  })
  return response.json() as TaskState[]
}

function names(api: TestApp) {
  return api.taskStates.stored.map((state) => state.name)
}

/** A project with the starter states Open, In progress and Done. */
async function withProject(api: TestApp) {
  const project = await addProject(api)
  const [open, inProgress, done] = api.taskStates.stored
  return { project, open, inProgress, done }
}

function addTask(api: TestApp, projectId: string, stateId: string) {
  return api.tasks.create(
    {
      projectId,
      typeId: api.taskTypes.stored[0].id,
      stateId,
      title: 'Ok',
      description: '',
    },
    api.users.stored[0].id,
  )
}

test('creates a task state and returns it', async () => {
  const api = buildTestApp()

  const response = await createState(api, review)

  expect(response.statusCode).toBe(201)
  expect(response.json()).toEqual({
    id: '00000004-0000-4000-8000-000000000003',
    projectId: api.projects.stored[0].id,
    name: 'In review',
    description: '',
    type: 'in_progress',
    taskCount: 0,
  })
  expect(api.taskStates.stored[3]).toMatchObject({
    createdBy: api.users.stored[0].id,
    updatedBy: api.users.stored[0].id,
  })
})

test('trims the name of a task state', async () => {
  const api = buildTestApp()

  await createState(api, { ...review, name: '  In review ' })

  expect(names(api)).toContain('In review')
})

test.each([
  ['a missing name', { type: 'open' }],
  ['a blank name', { name: '   ', type: 'open' }],
  ['a name that is too long', { name: 'x'.repeat(51), type: 'open' }],
  [
    'a description that is too long',
    { name: 'Later', type: 'open', description: 'x'.repeat(501) },
  ],
  ['a missing type', { name: 'Later' }],
  ['a type that does not exist', { name: 'Later', type: 'blocked' }],
  ['a project that does not exist', { ...review, projectId: UNKNOWN_ID }],
])('rejects a new task state with %s', async (_name, payload) => {
  const api = buildTestApp()

  const response = await createState(api, payload)

  expect(response.statusCode).toBe(400)
  expect(names(api)).toEqual(['Open', 'In progress', 'Done'])
})

test('keeps the description of a task state, trimmed', async () => {
  const api = buildTestApp()

  const response = await createState(api, {
    ...review,
    description: ' Somebody else checks the work. ',
  })

  expect(response.json().description).toBe('Somebody else checks the work.')
})

test('puts a new task state into no workflow', async () => {
  const api = buildTestApp()

  const response = await createState(api, review)

  const [type] = await api.taskTypes.list()
  expect(type.workflow.stateIds).not.toContain(response.json().id)
})

test('rejects a name that the project has, whatever the case', async () => {
  const api = buildTestApp()

  const response = await createState(api, { name: 'DONE', type: 'done' })

  expect(response.statusCode).toBe(409)
  expect(response.json().code).toBe('name_taken')
})

test('accepts a name that another project has', async () => {
  const api = buildTestApp()
  await addProject(api, 'Website')
  const app = await addProject(api, 'App')
  await createState(api, review)

  const response = await createState(api, { ...review, projectId: app.id })

  expect(response.statusCode).toBe(201)
})

test('lists the states from open to done, then by name', async () => {
  const api = buildTestApp()
  await createState(api, review)
  await createState(api, { name: 'Backlog', type: 'open' })
  await createState(api, { name: 'Cancelled', type: 'done' })

  const states = await listStates(api)

  expect(states.map((state) => state.name)).toEqual([
    'Backlog',
    'Open',
    'In progress',
    'In review',
    'Cancelled',
    'Done',
  ])
})

test('lists only the states of a project when one is asked for', async () => {
  const api = buildTestApp()
  await addProject(api, 'Website')
  const app = await addProject(api, 'App')
  await createState(api, review)

  const states = await listStates(api, `?projectId=${app.id}`)

  expect(states.map((state) => state.name)).toEqual([
    'Open',
    'In progress',
    'Done',
  ])
})

test('counts the tasks that are in a state', async () => {
  const api = buildTestApp()
  const { project, open } = await withProject(api)
  await signedIn(api)
  await addTask(api, project.id, open.id)

  const states = await listStates(api)

  expect(states.map((state) => state.taskCount)).toEqual([1, 0, 0])
})

test('changes a task state', async () => {
  const api = buildTestApp()
  const { inProgress } = await withProject(api)

  const response = await changeState(api, inProgress.id, {
    name: 'Doing',
    description: 'Somebody works on it.',
    type: 'open',
  })

  expect(response.statusCode).toBe(200)
  expect(response.json()).toMatchObject({ name: 'Doing', type: 'open' })
  expect(api.taskStates.stored[1]).toMatchObject({
    name: 'Doing',
    description: 'Somebody works on it.',
    type: 'open',
    updatedBy: api.users.stored[0].id,
  })
})

test('renames a start state and the last done state', async () => {
  const api = buildTestApp()
  const { open, done } = await withProject(api)

  const first = await changeState(api, open.id, { name: 'New', type: 'open' })
  const second = await changeState(api, done.id, {
    name: 'Closed',
    type: 'done',
  })

  expect(first.statusCode).toBe(200)
  expect(second.statusCode).toBe(200)
  expect(names(api)).toEqual(['New', 'In progress', 'Closed'])
})

test('does not map the start state of a workflow to another type', async () => {
  const api = buildTestApp()
  const { open } = await withProject(api)

  const response = await changeState(api, open.id, {
    name: 'Open',
    type: 'in_progress',
  })

  expect(response.statusCode).toBe(409)
  expect(response.json().code).toBe('is_start')
  expect(api.taskStates.stored[0].type).toBe('open')
})

test('does not map the last done state to another type', async () => {
  const api = buildTestApp()
  const { done } = await withProject(api)

  const response = await changeState(api, done.id, {
    name: 'Done',
    type: 'in_progress',
  })

  expect(response.statusCode).toBe(409)
  expect(response.json().code).toBe('last_done')
  expect(api.taskStates.stored[2].type).toBe('done')
})

test('does not map the only done state of a workflow to another type', async () => {
  const api = buildTestApp()
  const { done } = await withProject(api)
  // The project has one more done state, but the workflow does not.
  await createState(api, { name: 'Cancelled', type: 'done' })

  const response = await changeState(api, done.id, {
    name: 'Done',
    type: 'open',
  })

  expect(response.statusCode).toBe(409)
  expect(response.json().code).toBe('last_done')
})

test('maps a done state to another type when its workflows have one more', async () => {
  const api = buildTestApp()
  const { done } = await withProject(api)
  await createState(api, { name: 'Cancelled', type: 'done' })
  const [type] = await api.taskTypes.list()
  await api.taskTypes.setWorkflow(
    type.id,
    {
      ...type.workflow,
      stateIds: [...type.workflow.stateIds, api.taskStates.stored[3].id],
    },
    api.users.stored[0].id,
  )

  const response = await changeState(api, done.id, {
    name: 'Done',
    type: 'open',
  })

  expect(response.statusCode).toBe(200)
})

test('rejects a changed name that the project has', async () => {
  const api = buildTestApp()
  const { inProgress } = await withProject(api)

  const response = await changeState(api, inProgress.id, {
    name: 'done',
    type: 'in_progress',
  })

  expect(response.statusCode).toBe(409)
  expect(response.json().code).toBe('name_taken')
})

test('answers 404 when a state that does not exist is changed', async () => {
  const api = buildTestApp()

  const response = await changeState(api, UNKNOWN_ID, review)

  expect(response.statusCode).toBe(404)
})

test('deletes a task state', async () => {
  const api = buildTestApp()
  const { inProgress } = await withProject(api)

  const response = await deleteState(api, inProgress.id)

  expect(response.statusCode).toBe(204)
  expect(names(api)).toEqual(['Open', 'Done'])
})

test('takes a deleted state out of the workflows', async () => {
  const api = buildTestApp()
  const { open, inProgress, done } = await withProject(api)

  await deleteState(api, inProgress.id)

  const [type] = await api.taskTypes.list()
  expect(type.workflow.stateIds).toEqual([open.id, done.id])
  expect(type.workflow.transitions).toEqual([
    { fromStateId: open.id, toStateId: done.id, description: '' },
    { fromStateId: done.id, toStateId: open.id, description: '' },
  ])
})

test('does not delete the start state of a workflow', async () => {
  const api = buildTestApp()
  const { open } = await withProject(api)
  await createState(api, { name: 'Backlog', type: 'open' })

  const response = await deleteState(api, open.id)

  expect(response.statusCode).toBe(409)
  expect(response.json().code).toBe('is_start')
  expect(names(api)).toContain('Open')
})

test('does not delete the last open state', async () => {
  const api = buildTestApp()
  const { open } = await withProject(api)
  // Without a task type no workflow starts with the state.
  await api.taskTypes.delete(api.taskTypes.stored[0].id)

  const response = await deleteState(api, open.id)

  expect(response.statusCode).toBe(409)
  expect(response.json().code).toBe('last_open')
  expect(names(api)).toContain('Open')
})

test('does not delete the last done state', async () => {
  const api = buildTestApp()
  const { done } = await withProject(api)

  const response = await deleteState(api, done.id)

  expect(response.statusCode).toBe(409)
  expect(response.json().code).toBe('last_done')
  expect(names(api)).toContain('Done')
})

test('does not delete a state that a task is in', async () => {
  const api = buildTestApp()
  const { project, inProgress } = await withProject(api)
  await signedIn(api)
  await addTask(api, project.id, inProgress.id)

  const response = await deleteState(api, inProgress.id)

  expect(response.statusCode).toBe(409)
  expect(response.json().code).toBe('in_use')
  expect(names(api)).toContain('In progress')
})

test('answers 404 when a state that does not exist is deleted', async () => {
  const api = buildTestApp()

  const response = await deleteState(api, UNKNOWN_ID)

  expect(response.statusCode).toBe(404)
})

test('needs a signed-in account', async () => {
  const api = buildTestApp()

  const response = await api.app.inject({
    method: 'GET',
    url: '/api/task-states',
  })

  expect(response.statusCode).toBe(401)
})
