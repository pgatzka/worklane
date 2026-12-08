import { expect, test } from 'vitest'
import { addProject, buildTestApp, signedIn } from '../testing.ts'
import type { Project } from './repository.ts'

type TestApp = ReturnType<typeof buildTestApp>
type Headers = Awaited<ReturnType<typeof signedIn>>

const UNKNOWN_ID = '99999999-0000-4000-8000-000000000000'

async function createProject(api: TestApp, payload: object) {
  return api.app.inject({
    method: 'POST',
    url: '/api/projects',
    payload,
    headers: await signedIn(api),
  })
}

async function listProjects(api: TestApp, headers: Headers) {
  const response = await api.app.inject({
    method: 'GET',
    url: '/api/projects',
    headers,
  })
  return response.json() as Project[]
}

function post(api: TestApp, url: string, headers: Headers) {
  return api.app.inject({ method: 'POST', url, headers })
}

test('creates a project and returns it', async () => {
  const api = buildTestApp()

  const response = await createProject(api, {
    key: 'WEB',
    name: 'Website',
    description: 'The relaunch',
  })

  expect(response.statusCode).toBe(201)
  expect(response.json()).toEqual({
    id: '00000002-0000-4000-8000-000000000000',
    key: 'WEB',
    name: 'Website',
    description: 'The relaunch',
    favorite: false,
    createdAt: '2026-12-08T10:00:00.000Z',
  })
})

test('gives a new project the task type Task', async () => {
  const api = buildTestApp()

  await createProject(api, { key: 'WEB', name: 'Website' })

  expect(api.taskTypes.stored).toMatchObject([
    {
      projectId: api.projects.stored[0].id,
      name: 'Task',
      color: 'blue',
      icon: 'square-check',
      createdBy: api.users.stored[0].id,
    },
  ])
})

test('gives a new project three task states, and its type starts in Open', async () => {
  const api = buildTestApp()

  await createProject(api, { key: 'WEB', name: 'Website' })

  const by = {
    projectId: api.projects.stored[0].id,
    createdBy: api.users.stored[0].id,
  }
  expect(api.taskStates.stored).toMatchObject([
    { ...by, name: 'Open', type: 'open' },
    { ...by, name: 'In progress', type: 'in_progress' },
    { ...by, name: 'Done', type: 'done' },
  ])
  const stateIds = api.taskStates.stored.map((state) => state.id)
  expect(api.taskTypes.stored[0].workflow).toMatchObject({
    startStateId: stateIds[0],
    stateIds,
  })
})

test('records who created a project', async () => {
  const api = buildTestApp()

  await createProject(api, { key: 'WEB', name: 'Website' })

  expect(api.projects.stored[0]).toMatchObject({
    createdBy: api.users.stored[0].id,
    updatedBy: api.users.stored[0].id,
  })
})

test('trims the name and stores an empty description when none is sent', async () => {
  const api = buildTestApp()

  await createProject(api, { key: 'WEB', name: '  Website ' })

  expect(api.projects.stored[0]).toMatchObject({
    name: 'Website',
    description: '',
  })
})

test.each([
  ['a missing name', { key: 'WEB', description: 'Only a description' }],
  ['a blank name', { key: 'WEB', name: '   ' }],
  ['a name that is too long', { key: 'WEB', name: 'x'.repeat(101) }],
  [
    'a description that is too long',
    { key: 'WEB', name: 'Ok', description: 'x'.repeat(5001) },
  ],
  ['a missing key', { name: 'Ok' }],
  ['an empty key', { key: '', name: 'Ok' }],
  ['a key that is too long', { key: 'WEBSIT', name: 'Ok' }],
  ['a key in lower case', { key: 'web', name: 'Ok' }],
  ['a key with other characters', { key: 'W-B', name: 'Ok' }],
])('rejects %s', async (_name, payload) => {
  const api = buildTestApp()

  const response = await createProject(api, payload)

  expect(response.statusCode).toBe(400)
  expect(api.projects.stored).toEqual([])
})

test('accepts a key of letters and digits', async () => {
  const api = buildTestApp()

  const response = await createProject(api, { key: 'A1B2C', name: 'Ok' })

  expect(response.statusCode).toBe(201)
  expect(api.projects.stored[0].key).toBe('A1B2C')
})

test('refuses a key that another project has', async () => {
  const api = buildTestApp()
  await createProject(api, { key: 'WEB', name: 'Website' })

  const response = await createProject(api, { key: 'WEB', name: 'Webshop' })

  expect(response.statusCode).toBe(409)
  expect(response.json().code).toBe('key_taken')
  expect(api.projects.stored).toHaveLength(1)
})

test('refuses a name that another project has, whatever the case', async () => {
  const api = buildTestApp()
  await createProject(api, { key: 'WEB', name: 'Website' })

  const response = await createProject(api, { key: 'WEB2', name: ' website ' })

  expect(response.statusCode).toBe(409)
  expect(response.json().code).toBe('name_taken')
  expect(api.projects.stored).toHaveLength(1)
})

test('lists the projects by name', async () => {
  const api = buildTestApp()
  await addProject(api, 'Website')
  await addProject(api, 'App')

  const projects = await listProjects(api, await signedIn(api))

  expect(projects.map((project) => project.name)).toEqual(['App', 'Website'])
})

function patch(api: TestApp, url: string, headers: Headers, payload: object) {
  return api.app.inject({ method: 'PATCH', url, headers, payload })
}

test('changes the description of a project', async () => {
  const api = buildTestApp()
  const project = await addProject(api)
  const headers = await signedIn(api)

  const response = await patch(api, `/api/projects/${project.id}`, headers, {
    description: '  The relaunch ',
  })

  expect(response.statusCode).toBe(200)
  expect(response.json()).toMatchObject({
    id: project.id,
    name: 'Website',
    description: 'The relaunch',
  })
  expect(api.projects.stored[0]).toMatchObject({
    description: 'The relaunch',
    updatedBy: api.users.stored[0].id,
  })
})

test.each([
  ['a description that is too long', { description: 'x'.repeat(5001) }],
  ['no description', {}],
])('does not change a project with %s', async (_name, payload) => {
  const api = buildTestApp()
  const project = await addProject(api)

  const response = await patch(
    api,
    `/api/projects/${project.id}`,
    await signedIn(api),
    payload,
  )

  expect(response.statusCode).toBe(400)
  expect(api.projects.stored[0]).toMatchObject({
    name: 'Website',
    description: '',
  })
})

test('answers 404 when the project to change does not exist', async () => {
  const api = buildTestApp()

  const response = await patch(
    api,
    `/api/projects/${UNKNOWN_ID}`,
    await signedIn(api),
    { description: 'Ok' },
  )

  expect(response.statusCode).toBe(404)
})

test('marks a project as a favorite of the account only', async () => {
  const api = buildTestApp()
  const project = await addProject(api)
  const ada = await signedIn(api)
  const grace = await signedIn(api)

  const response = await post(api, `/api/projects/${project.id}/favorite`, ada)

  expect(response.statusCode).toBe(200)
  expect(response.json()).toMatchObject({ id: project.id, favorite: true })
  expect((await listProjects(api, ada))[0].favorite).toBe(true)
  expect((await listProjects(api, grace))[0].favorite).toBe(false)
})

test('removes a project from the favorites', async () => {
  const api = buildTestApp()
  const project = await addProject(api)
  const headers = await signedIn(api)
  await post(api, `/api/projects/${project.id}/favorite`, headers)

  const response = await post(
    api,
    `/api/projects/${project.id}/unfavorite`,
    headers,
  )

  expect(response.json()).toMatchObject({ favorite: false })
  expect((await listProjects(api, headers))[0].favorite).toBe(false)
})

test('answers 404 when the project to mark does not exist', async () => {
  const api = buildTestApp()

  const response = await post(
    api,
    `/api/projects/${UNKNOWN_ID}/favorite`,
    await signedIn(api),
  )

  expect(response.statusCode).toBe(404)
  expect(api.projects.favorites.size).toBe(0)
})

test('needs a signed-in account', async () => {
  const api = buildTestApp()

  const response = await api.app.inject({ method: 'GET', url: '/api/projects' })

  expect(response.statusCode).toBe(401)
})
