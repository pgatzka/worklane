import { screen, waitFor, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import {
  anna,
  app,
  ben,
  bug,
  details,
  heading,
  mockBackend,
  noAnswer,
  openApp,
  refusal,
  task,
  webTask,
  website,
} from '../testing.tsx'
import type { Call } from '../testing.tsx'

const inactive = { ...ben, key: 'key-old', username: 'old', active: false }

async function open(answers: Record<string, unknown> = {}) {
  const calls = mockBackend({
    'GET /api/me': anna,
    'GET /api/projects': [app, website],
    'GET /api/task-types': [bug, task],
    'GET /api/tasks': { tasks: [] },
    'GET /api/tasks/key-1': details,
    'GET /api/assignees': [ben, inactive],
    ...answers,
  })
  const { user } = openApp('/projects/key-web/tasks/key-1')
  await heading('Write it')
  return { calls, user }
}

function select(name: string) {
  return screen.getByRole<HTMLSelectElement>('combobox', { name })
}

function button(name: string) {
  return screen.getByRole('button', { name })
}

function changes(calls: Call[]) {
  return calls
    .filter(({ route }) => route.startsWith('PATCH'))
    .map((c) => c.body)
}

test('shows the task and its fields', async () => {
  await open()

  expect(document.title).toBe('WEB-1 Write it – worklane')
  expect(screen.getByText('All of it')).toBeTruthy()
  expect(select('State of WEB-1').value).toBe('key-open')
  expect(select('Type').value).toBe('key-task')
  expect(screen.getByText('by anna')).toBeTruthy()
  expect(screen.getByText('by the system')).toBeTruthy()
})

test.each([
  ['does not exist', refusal(404, 'not_found')],
  [
    'is one of another project',
    { ...details, task: { ...webTask, project: app } },
  ],
])('says so when the task %s', async (_, answer) => {
  mockBackend({
    'GET /api/me': anna,
    'GET /api/projects': [app, website],
    'GET /api/tasks/key-1': answer,
  })
  openApp('/projects/key-web/tasks/key-1')

  expect(await heading('Task not found')).toBeTruthy()
})

test('loads the task again after a failure', async () => {
  const answers: Record<string, unknown> = {
    'GET /api/me': anna,
    'GET /api/projects': [website],
    'GET /api/tasks/key-1': noAnswer,
  }
  mockBackend(answers)
  const { user } = openApp('/projects/key-web/tasks/key-1')
  await screen.findByRole('alert')
  answers['GET /api/tasks/key-1'] = details
  await user.click(button('Try again'))

  expect(await heading('Write it')).toBeTruthy()
})

test('edits the title only and gives the focus back', async () => {
  const { calls, user } = await open({ 'PATCH /api/tasks/key-1': details })
  await user.click(button('Edit'))
  expect(document.activeElement).toBe(screen.getByLabelText('Title'))
  await user.keyboard(' now {Enter}')

  await waitFor(() => expect(document.activeElement).toBe(button('Edit')))
  expect(changes(calls)).toEqual([{ title: 'Write it now' }])
  expect(screen.getByText('Task saved')).toBeTruthy()
})

test('does not save an empty title', async () => {
  const { calls, user } = await open()
  await user.click(button('Edit'))
  await user.clear(screen.getByLabelText('Title'))
  await user.click(button('Save'))

  expect(screen.getByText('Enter a title.')).toBeTruthy()
  expect(changes(calls)).toEqual([])
})

test('keeps the form open when the server does not answer', async () => {
  const { user } = await open({ 'PATCH /api/tasks/key-1': noAnswer })
  await user.click(button('Edit'))
  await user.keyboard('!{Enter}')

  expect((await screen.findByRole('alert')).textContent).toContain(
    'Could not save the task',
  )
  expect(screen.getByLabelText<HTMLInputElement>('Title').value).toBe(
    'Write it!',
  )
})

test('drops the changes when editing is cancelled', async () => {
  const { user } = await open()
  await user.click(button('Edit'))
  await user.keyboard('!')
  await user.click(button('Cancel'))

  expect(await heading('Write it')).toBeTruthy()
  expect(document.activeElement).toBe(button('Edit'))
})

test('warns before unsaved changes are lost', async () => {
  const { user } = await open()
  await user.click(button('Edit'))
  await user.keyboard('!')
  await user.click(screen.getByRole('link', { name: 'Tasks' }))

  expect(
    screen.getByRole('dialog', { name: 'Leave without saving?' }),
  ).toBeTruthy()
})

test('asks before it changes the type', async () => {
  let current = details
  const { calls, user } = await open({
    'GET /api/tasks/key-1': () => current,
    'PATCH /api/tasks/key-1': () => {
      current = { ...details, task: { ...webTask, type: bug } }
      return current
    },
  })
  await waitFor(() => expect(select('Type').options).toHaveLength(2))
  await user.selectOptions(select('Type'), 'Bug')
  await user.click(button('Cancel'))
  expect(select('Type').value).toBe('key-task')
  expect(changes(calls)).toEqual([])

  await user.selectOptions(select('Type'), 'Bug')
  await user.click(button('Change type'))
  await waitFor(() => expect(screen.queryByRole('dialog')).toBeNull())
  expect(select('Type').value).toBe('key-bug')
  expect(changes(calls)).toEqual([{ type: 'key-bug' }])
})

test('assigns the task to an active account and to nobody', async () => {
  let current = details
  const { calls, user } = await open({
    'GET /api/tasks/key-1': () => current,
    'PATCH /api/tasks/key-1': ({ body }: Call) => {
      const { account } = (body as { assignee: { account: string | null } })
        .assignee
      current = {
        ...details,
        task: { ...webTask, assignee: account ? ben : undefined },
      }
      return current
    },
  })
  await waitFor(() =>
    expect(Array.from(select('Assignee').options, ({ text }) => text)).toEqual([
      'Nobody',
      'ben',
    ]),
  )
  await user.selectOptions(select('Assignee'), 'ben')
  await waitFor(() => expect(select('Assignee').value).toBe('key-ben'))
  // The first change has to be finished before the next one counts.
  await waitFor(async () => {
    await user.selectOptions(select('Assignee'), 'Nobody')
    expect(changes(calls)).toHaveLength(2)
  })
  await waitFor(() => expect(select('Assignee').value).toBe(''))
  expect(changes(calls)).toEqual([
    { assignee: { account: 'key-ben' } },
    { assignee: { account: null } },
  ])
})

test('keeps showing an assignee whose account is not active', async () => {
  await open({
    'GET /api/tasks/key-1': {
      ...details,
      task: { ...webTask, assignee: inactive },
    },
  })
  expect(select('Assignee').selectedOptions[0]?.text).toBe('old (inactive)')
})

test('says so when the assignee cannot be changed', async () => {
  const { user } = await open({
    'PATCH /api/tasks/key-1': refusal(400, 'unknown_assignee'),
  })
  await waitFor(() => expect(select('Assignee').options).toHaveLength(2))
  await user.selectOptions(select('Assignee'), 'ben')

  expect((await screen.findByRole('alert')).textContent).toContain(
    'Could not change the assignee',
  )
  expect(select('Assignee').value).toBe('')
})

test('deletes the task after a confirmation and opens its project', async () => {
  const { user } = await open({ 'DELETE /api/tasks/key-1': undefined })
  await user.click(button('Delete'))
  await user.click(button('Cancel'))
  expect(document.activeElement).toBe(button('Delete'))

  await user.click(button('Delete'))
  const dialog = within(screen.getByRole('dialog', { name: 'Delete WEB-1?' }))
  await user.click(dialog.getByRole('button', { name: 'Delete task' }))
  expect(await heading('Website')).toBeTruthy()
  expect(screen.getByText('Task WEB-1 deleted')).toBeTruthy()
})
