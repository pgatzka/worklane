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

  // A new type gets every state of the project and every move.
  const [open, inProgress, done] = api.taskStates.stored
  expect(response.statusCode).toBe(201)
  expect(response.json()).toEqual({
    id: '00000003-0000-4000-8000-000000000001',
    projectId: api.projects.stored[0].id,
    name: 'Bug',
    description: '',
    color: 'red',
    icon: 'bug',
    taskCount: 0,
    workflow: {
      startStateId: open.id,
      stateIds: [open.id, inProgress.id, done.id],
      transitions: [
        { fromStateId: open.id, toStateId: inProgress.id, description: '' },
        { fromStateId: open.id, toStateId: done.id, description: '' },
        { fromStateId: inProgress.id, toStateId: open.id, description: '' },
        { fromStateId: inProgress.id, toStateId: done.id, description: '' },
        { fromStateId: done.id, toStateId: open.id, description: '' },
        { fromStateId: done.id, toStateId: inProgress.id, description: '' },
      ],
    },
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
  ['a description that is too long', { ...bug, description: 'x'.repeat(501) }],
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

test('changes the name, description, color and icon of a type', async () => {
  const api = buildTestApp()
  await addProject(api)
  const [type] = api.taskTypes.stored

  const response = await changeType(api, type.id, {
    ...bug,
    name: ' Defect ',
    description: ' Something does not work. ',
  })

  expect(response.statusCode).toBe(200)
  expect(response.json()).toMatchObject({
    id: type.id,
    name: 'Defect',
    description: 'Something does not work.',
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

async function changeWorkflow(api: TestApp, id: string, payload: object) {
  return api.app.inject({
    method: 'PUT',
    url: `/api/task-types/${id}/workflow`,
    payload,
    headers: await signedIn(api),
  })
}

/** A project with its starter type and the states Open, In progress, Done. */
async function withProject(api: TestApp) {
  const project = await addProject(api)
  const [type] = api.taskTypes.stored
  const [open, inProgress, done] = api.taskStates.stored
  return { project, type, open, inProgress, done }
}

test('replaces the workflow of a type', async () => {
  const api = buildTestApp()
  const { type, open, done } = await withProject(api)
  const workflow = {
    startStateId: open.id,
    stateIds: [open.id, done.id],
    transitions: [
      {
        fromStateId: open.id,
        toStateId: done.id,
        description: ' When it works. ',
      },
    ],
  }

  const response = await changeWorkflow(api, type.id, workflow)

  expect(response.statusCode).toBe(200)
  expect(response.json().workflow).toEqual({
    ...workflow,
    transitions: [
      {
        fromStateId: open.id,
        toStateId: done.id,
        description: 'When it works.',
      },
    ],
  })
  expect((await api.taskTypes.find(type.id))?.workflow).toEqual(
    response.json().workflow,
  )
})

test('gives a transition without a description an empty one', async () => {
  const api = buildTestApp()
  const { type, open, done } = await withProject(api)

  const response = await changeWorkflow(api, type.id, {
    startStateId: open.id,
    stateIds: [open.id, done.id],
    transitions: [{ fromStateId: open.id, toStateId: done.id }],
  })

  expect(response.json().workflow.transitions[0].description).toBe('')
})

test('leaves the workflows of other types alone', async () => {
  const api = buildTestApp()
  const { type, open, done } = await withProject(api)
  await createType(api, bug)

  await changeWorkflow(api, type.id, {
    startStateId: open.id,
    stateIds: [open.id, done.id],
    transitions: [],
  })

  const [bugType] = await listTypes(api)
  expect(bugType.workflow.stateIds).toHaveLength(3)
  expect(bugType.workflow.transitions).toHaveLength(6)
})

test('rejects a workflow with a state of another project', async () => {
  const api = buildTestApp()
  const { type, open, done } = await withProject(api)
  await addProject(api, 'App')
  const stateOfApp = api.taskStates.stored[3]

  const response = await changeWorkflow(api, type.id, {
    startStateId: open.id,
    stateIds: [open.id, done.id, stateOfApp.id],
    transitions: [],
  })

  expect(response.statusCode).toBe(400)
  expect(response.json().code).toBe('unknown_state')
})

test('rejects a start state that is not open', async () => {
  const api = buildTestApp()
  const { type, open, inProgress, done } = await withProject(api)

  const response = await changeWorkflow(api, type.id, {
    startStateId: inProgress.id,
    stateIds: [open.id, inProgress.id, done.id],
    transitions: [],
  })

  expect(response.statusCode).toBe(400)
  expect(response.json().code).toBe('invalid_start')
})

test('rejects a start state that the workflow does not have', async () => {
  const api = buildTestApp()
  const { type, open, inProgress, done } = await withProject(api)

  const response = await changeWorkflow(api, type.id, {
    startStateId: open.id,
    stateIds: [inProgress.id, done.id],
    transitions: [],
  })

  expect(response.statusCode).toBe(400)
  expect(response.json().code).toBe('invalid_start')
})

test('rejects a workflow without a done state', async () => {
  const api = buildTestApp()
  const { type, open, inProgress } = await withProject(api)

  const response = await changeWorkflow(api, type.id, {
    startStateId: open.id,
    stateIds: [open.id, inProgress.id],
    transitions: [],
  })

  expect(response.statusCode).toBe(400)
  expect(response.json().code).toBe('no_done')
})

test.each([
  ['from a state to itself', (a: string) => [[a, a]]],
  ['to a state outside the workflow', (a: string, b: string) => [[a, b]]],
  [
    'that is there twice',
    (a: string, _b: string, c: string) => [
      [a, c],
      [a, c],
    ],
  ],
])('rejects a transition %s', async (_name, pairs) => {
  const api = buildTestApp()
  const { type, open, inProgress, done } = await withProject(api)

  const response = await changeWorkflow(api, type.id, {
    startStateId: open.id,
    stateIds: [open.id, done.id],
    transitions: pairs(open.id, inProgress.id, done.id).map(
      ([fromStateId, toStateId]) => ({ fromStateId, toStateId }),
    ),
  })

  expect(response.statusCode).toBe(400)
  expect(response.json().code).toBe('invalid_transition')
  expect((await api.taskTypes.find(type.id))?.workflow.stateIds).toHaveLength(3)
})

test('keeps a state in the workflow that a task of the type is in', async () => {
  const api = buildTestApp()
  const { project, type, open, inProgress, done } = await withProject(api)
  await signedIn(api)
  await api.tasks.create(
    {
      projectId: project.id,
      typeId: type.id,
      stateId: inProgress.id,
      title: 'Ok',
      description: '',
    },
    api.users.stored[0].id,
  )

  const response = await changeWorkflow(api, type.id, {
    startStateId: open.id,
    stateIds: [open.id, done.id],
    transitions: [],
  })

  expect(response.statusCode).toBe(409)
  expect(response.json().code).toBe('state_in_use')
  expect((await api.taskTypes.find(type.id))?.workflow.stateIds).toHaveLength(3)
})

test('answers 404 for a type that does not exist', async () => {
  const api = buildTestApp()

  expect((await changeType(api, UNKNOWN_ID, bug)).statusCode).toBe(404)
  expect((await deleteType(api, UNKNOWN_ID)).statusCode).toBe(404)
  expect(
    (
      await changeWorkflow(api, UNKNOWN_ID, {
        startStateId: UNKNOWN_ID,
        stateIds: [UNKNOWN_ID],
        transitions: [],
      })
    ).statusCode,
  ).toBe(404)
})

test('needs a signed-in account', async () => {
  const api = buildTestApp()

  const response = await api.app.inject({
    method: 'GET',
    url: '/api/task-types',
  })

  expect(response.statusCode).toBe(401)
})
