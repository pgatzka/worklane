import { expect, test } from 'vitest'
import { addProject, buildTestApp, signedIn } from '../testing.ts'
import type { TaskType } from './repository.ts'

type TestApp = ReturnType<typeof buildTestApp>

const UNKNOWN_ID = '99999999-0000-4000-8000-000000000000'
const bug = { name: 'Bug', color: 'red', icon: 'bug' }

// Adds the type to the first project, which is added when there is none,
// unless the payload names a project itself.
async function createType(api: TestApp, payload: object) {
  const headers = await signedIn(api)
  const [project = await addProject(api)] = api.projects.stored
  return api.app.inject({
    method: 'POST',
    url: '/api/task-types',
    payload: { projectId: project.id, ...payload },
    headers,
  })
}

async function changeType(api: TestApp, id: string, payload: object) {
  return api.app.inject({
    method: 'PATCH',
    url: `/api/task-types/${id}`,
    payload,
    headers: await signedIn(api),
  })
}

async function deleteType(api: TestApp, id: string) {
  return api.app.inject({
    method: 'DELETE',
    url: `/api/task-types/${id}`,
    headers: await signedIn(api),
  })
}

async function listTypes(api: TestApp, query = '') {
  const response = await api.app.inject({
    method: 'GET',
    url: `/api/task-types${query}`,
    headers: await signedIn(api),
  })
  return response.json() as TaskType[]
}

function names(api: TestApp) {
  return api.taskTypes.stored.map((type) => type.name)
}

test('creates a task type and returns it', async () => {
  const api = buildTestApp()

  const response = await createType(api, bug)

  expect(response.statusCode).toBe(201)
  expect(response.json()).toEqual({
    id: '00000003-0000-4000-8000-000000000001',
    projectId: api.projects.stored[0].id,
    name: 'Bug',
    color: 'red',
    icon: 'bug',
    taskCount: 0,
  })
  expect(api.taskTypes.stored[1]).toMatchObject({
    createdBy: api.users.stored[0].id,
    updatedBy: api.users.stored[0].id,
  })
})

test.each([
  ['a missing name', { ...bug, name: undefined }],
  ['a blank name', { ...bug, name: '  ' }],
  ['a name that is too long', { ...bug, name: 'x'.repeat(51) }],
  ['a missing color', { ...bug, color: undefined }],
  ['a color that is not offered', { ...bug, color: '#ff0000' }],
  ['a missing icon', { ...bug, icon: undefined }],
  ['an icon that is not offered', { ...bug, icon: 'skull' }],
  ['a project that does not exist', { ...bug, projectId: UNKNOWN_ID }],
])('rejects %s', async (_name, payload) => {
  const api = buildTestApp()

  const response = await createType(api, payload)

  expect(response.statusCode).toBe(400)
  expect(names(api)).toEqual(['Task'])
})

test('refuses a name that the project has, whatever the case', async () => {
  const api = buildTestApp()

  const response = await createType(api, { ...bug, name: ' task ' })

  expect(response.statusCode).toBe(409)
  expect(response.json().code).toBe('name_taken')
  expect(names(api)).toEqual(['Task'])
})

test('accepts a name that only another project has', async () => {
  const api = buildTestApp()
  await addProject(api, 'Website')
  const app = await addProject(api, 'App')
  await createType(api, bug)

  const response = await createType(api, { ...bug, projectId: app.id })

  expect(response.statusCode).toBe(201)
})

test('lists the types of a project by name, with their number of tasks', async () => {
  const api = buildTestApp()
  const website = await addProject(api, 'Website')
  await addProject(api, 'App')
  await createType(api, bug)
  const [task] = api.taskTypes.stored
  await api.tasks.create(
    {
      projectId: website.id,
      typeId: task.id,
      stateId: api.taskStates.stored[0].id,
      title: 'Ok',
      description: '',
    },
    api.users.stored[0].id,
  )

  const all = await listTypes(api)
  const ofWebsite = await listTypes(api, `?projectId=${website.id}`)

  expect(all).toHaveLength(3)
  expect(ofWebsite.map(({ name, taskCount }) => ({ name, taskCount }))).toEqual(
    [
      { name: 'Bug', taskCount: 0 },
      { name: 'Task', taskCount: 1 },
    ],
  )
})

test('changes the name, color and icon of a type', async () => {
  const api = buildTestApp()
  await addProject(api)
  const [type] = api.taskTypes.stored

  const response = await changeType(api, type.id, { ...bug, name: ' Defect ' })

  expect(response.statusCode).toBe(200)
  expect(response.json()).toMatchObject({
    id: type.id,
    name: 'Defect',
    color: 'red',
    icon: 'bug',
  })
  // The system created it; a user changed it.
  expect(api.taskTypes.stored[0]).toMatchObject({
    name: 'Defect',
    createdBy: null,
    updatedBy: api.users.stored[0].id,
  })
})

test('lets a type keep its name in another case', async () => {
  const api = buildTestApp()
  await addProject(api)
  const [type] = api.taskTypes.stored

  const response = await changeType(api, type.id, { ...bug, name: 'TASK' })

  expect(response.statusCode).toBe(200)
})

test('refuses to rename a type to the name of another one', async () => {
  const api = buildTestApp()
  await createType(api, bug)
  const [task] = api.taskTypes.stored

  const response = await changeType(api, task.id, { ...bug, name: 'bug' })

  expect(response.statusCode).toBe(409)
  expect(response.json().code).toBe('name_taken')
  expect(names(api)).toEqual(['Task', 'Bug'])
})

test('does not change a type with an icon that is not offered', async () => {
  const api = buildTestApp()
  await addProject(api)
  const [type] = api.taskTypes.stored

  const response = await changeType(api, type.id, { ...bug, icon: 'skull' })

  expect(response.statusCode).toBe(400)
  expect(api.taskTypes.stored[0].icon).toBe('square-check')
})

test('deletes a type that no task has', async () => {
  const api = buildTestApp()
  await addProject(api)
  const [type] = api.taskTypes.stored

  const response = await deleteType(api, type.id)

  expect(response.statusCode).toBe(204)
  expect(api.taskTypes.stored).toEqual([])
})

test('keeps a type that a task has', async () => {
  const api = buildTestApp()
  const project = await addProject(api)
  const [type] = api.taskTypes.stored
  await signedIn(api)
  await api.tasks.create(
    {
      projectId: project.id,
      typeId: type.id,
      stateId: api.taskStates.stored[0].id,
      title: 'Ok',
      description: '',
    },
    api.users.stored[0].id,
  )

  const response = await deleteType(api, type.id)

  expect(response.statusCode).toBe(409)
  expect(response.json().code).toBe('in_use')
  expect(names(api)).toEqual(['Task'])
})

test('answers 404 for a type that does not exist', async () => {
  const api = buildTestApp()

  expect((await changeType(api, UNKNOWN_ID, bug)).statusCode).toBe(404)
  expect((await deleteType(api, UNKNOWN_ID)).statusCode).toBe(404)
})

test('needs a signed-in account', async () => {
  const api = buildTestApp()

  const response = await api.app.inject({
    method: 'GET',
    url: '/api/task-types',
  })

  expect(response.statusCode).toBe(401)
})
