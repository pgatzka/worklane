import { screen, waitFor, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import {
  anna,
  bug,
  done,
  heading,
  inProgress,
  mockBackend,
  noAnswer,
  open as openState,
  openApp,
  refusal,
  task,
  website,
} from '../testing.tsx'

const address = '/projects/key-web/settings/workflows/key-task'

async function open(answers: Record<string, unknown> = {}) {
  const calls = mockBackend({
    'GET /api/me': anna,
    'GET /api/projects': [website],
    'GET /api/task-states': [openState, inProgress, done],
    'GET /api/task-types': [bug, task],
    ...answers,
  })
  const { user } = openApp(address)
  await screen.findByRole('form', { name: 'Workflow of Task' })
  return { calls, user }
}

function box(name: string) {
  return screen.getByRole<HTMLInputElement>('checkbox', { name })
}

function button(name: string) {
  return screen.getByRole<HTMLButtonElement>('button', { name })
}

test('shows the states, the start state and the transitions', async () => {
  await open()

  expect(box('Open').checked).toBe(true)
  expect(box('In progress').checked).toBe(false)
  expect(
    screen.getByRole<HTMLSelectElement>('combobox', {
      name: 'New tasks start in',
    }).value,
  ).toBe('key-open')
  expect(box('From Open to Done').checked).toBe(true)
  expect(
    screen.getByRole<HTMLInputElement>('textbox', {
      name: 'Description of the move from Open to Done',
    }).value,
  ).toBe('Tested')
  expect(button('Save workflow').disabled).toBe(true)
})

test('draws what is being edited before it is saved', async () => {
  const { user } = await open()
  const diagram = within(
    screen.getByRole('region', { name: 'Diagram of the workflow' }),
  )
  // Once in the box of the state; its badge has the name of the type.
  expect(diagram.queryByText('In progress')).toBeNull()
  await user.click(box('In progress'))
  expect(diagram.getAllByText('In progress')).toHaveLength(2)
})

test('saves the changed workflow', async () => {
  let saved = task
  const { calls, user } = await open({
    'GET /api/task-types': () => [bug, saved],
    'PUT /api/task-types/key-task/workflow': ({ body }: { body: unknown }) => {
      saved = { ...task, workflow: body as typeof task.workflow }
      return saved
    },
  })
  await user.click(box('In progress'))
  await user.click(box('From Open to In progress'))
  await user.type(
    screen.getByRole('textbox', {
      name: 'Description of the move from Open to In progress',
    }),
    'Started',
  )
  await user.click(button('Save workflow'))

  expect(await screen.findByText('Workflow saved')).toBeTruthy()
  expect(calls.find(({ route }) => route.startsWith('PUT'))?.body).toEqual({
    start: 'key-open',
    states: ['key-open', 'key-done', 'key-progress'],
    transitions: [
      { from: 'key-open', to: 'key-done', description: 'Tested' },
      { from: 'key-open', to: 'key-progress', description: 'Started' },
    ],
  })
  expect(screen.getByText('No changes')).toBeTruthy()
})

test('cannot save a workflow that a task cannot get through', async () => {
  const { user } = await open()
  await user.click(box('From Open to Done'))

  expect(screen.getByText(/Allow moves that lead/)).toBeTruthy()
  expect(button('Save workflow').disabled).toBe(true)
})

test('discards the changes', async () => {
  const { user } = await open()
  await user.click(box('In progress'))
  await user.click(button('Discard changes'))

  expect(box('In progress').checked).toBe(false)
})

test('warns before unsaved changes are lost', async () => {
  const { user } = await open()
  await user.click(box('In progress'))
  await user.click(screen.getByRole('link', { name: 'Settings of Website' }))

  expect(
    screen.getByRole('dialog', { name: 'Leave without saving?' }),
  ).toBeTruthy()
})

test.each([
  ['the server refuses', refusal(400, 'unreachable_done'), 'done state'],
  ['the server does not answer', noAnswer, 'Check your connection'],
])('keeps the changes when %s', async (_, answer, text) => {
  const { user } = await open({
    'PUT /api/task-types/key-task/workflow': answer,
  })
  await user.click(box('In progress'))
  await user.click(button('Save workflow'))

  expect((await screen.findByRole('alert')).textContent).toContain(text)
  await waitFor(() => expect(box('In progress').checked).toBe(true))
})

test('says so when the project has no such task type', async () => {
  mockBackend({
    'GET /api/me': anna,
    'GET /api/projects': [website],
    'GET /api/task-states': [openState, done],
    'GET /api/task-types': [bug],
  })
  openApp(address)

  expect(await heading('Task type not found')).toBeTruthy()
})
