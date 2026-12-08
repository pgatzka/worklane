import { screen, waitFor, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import {
  anna,
  done,
  inProgress,
  mockBackend,
  noAnswer,
  open as openState,
  openApp,
  refusal,
  website,
} from '../testing.tsx'

const review = { ...inProgress, key: 'key-review', name: 'Review' }

async function open(answers: Record<string, unknown> = {}) {
  const calls = mockBackend({
    'GET /api/me': anna,
    'GET /api/projects': [website],
    'GET /api/task-types': [],
    'GET /api/task-states': [openState, inProgress, done],
    ...answers,
  })
  const { user } = openApp('/projects/key-web/settings')
  const section = within(
    await screen.findByRole('region', { name: 'Task states' }),
  )
  return { calls, user, section }
}

function button(name: string) {
  return screen.getByRole<HTMLButtonElement>('button', { name })
}

test('lists the states of the project with what they count as', async () => {
  const { calls, section } = await open()

  expect(
    section.getAllByRole('listitem').map((row) => row.textContent),
  ).toEqual([
    expect.stringContaining('OpenOpen'),
    expect.stringContaining('In progressIn progressSomebody is on itNo tasks'),
    expect.stringContaining('DoneDone'),
  ])
  expect(
    calls.some(({ url }) => url === '/api/task-states?project=key-web'),
  ).toBe(true)
})

test('adds a state with the chosen type and gives the focus back', async () => {
  const states = [openState, inProgress, done]
  const { calls, user, section } = await open({
    'GET /api/task-states': () => states,
    'POST /api/task-states': () => {
      states.push({ ...done, key: 'key-cancelled', name: 'Cancelled' })
      return states[3]
    },
  })
  await user.click(button('Add state'))
  const form = within(screen.getByRole('form', { name: 'Add state' }))
  expect(document.activeElement).toBe(form.getByLabelText('Name'))
  await user.keyboard(' Cancelled ')
  await user.click(form.getByRole('radio', { name: 'Done' }))
  await user.click(form.getByRole('button', { name: 'Add state' }))

  expect(await section.findByText('Cancelled')).toBeTruthy()
  expect(calls.find(({ route }) => route.startsWith('POST'))?.body).toEqual({
    project: 'key-web',
    name: 'Cancelled',
    description: '',
    type: 'done',
  })
  await waitFor(() => expect(document.activeElement).toBe(button('Add state')))
})

test('changes a state in its row and gives the focus back', async () => {
  const { calls, user } = await open({
    'PATCH /api/task-states/key-progress': inProgress,
  })
  await user.click(button('Edit In progress'))
  await user.keyboard('!{Enter}')

  await waitFor(() =>
    expect(document.activeElement).toBe(button('Edit In progress')),
  )
  expect(calls.find(({ route }) => route.startsWith('PATCH'))?.body).toEqual({
    name: 'In progress!',
    description: 'Somebody is on it',
    type: 'in_progress',
  })
})

test('gives the focus back when editing is cancelled', async () => {
  const { user } = await open()
  await user.click(button('Edit Done'))
  await user.click(button('Cancel'))

  expect(document.activeElement).toBe(button('Edit Done'))
})

test('asks for a name instead of sending an empty one', async () => {
  const { calls, user } = await open()
  await user.click(button('Add state'))
  await user.keyboard('{Enter}')

  expect(screen.getByText('Enter a name.')).toBeTruthy()
  expect(calls.some(({ route }) => route.startsWith('POST'))).toBe(false)
})

test('marks a name that is taken and keeps the input', async () => {
  const { user } = await open({
    'POST /api/task-states': refusal(409, 'name_taken'),
  })
  await user.click(button('Add state'))
  await user.keyboard('Open{Enter}')

  const form = within(screen.getByRole('form', { name: 'Add state' }))
  const name = form.getByLabelText<HTMLInputElement>('Name')
  await waitFor(() => expect(name.getAttribute('aria-invalid')).toBe('true'))
  expect(name.value).toBe('Open')
})

test('keeps the type and the row of a state that the project needs', async () => {
  const { user, section } = await open()

  expect(button('Delete Open').disabled).toBe(true)
  expect(button('Delete Done').disabled).toBe(true)
  expect(button('Delete In progress').disabled).toBe(false)
  expect(
    section.getByText('The only done state; a project needs one'),
  ).toBeTruthy()

  await user.click(button('Edit Done'))
  expect(
    screen.getByRole<HTMLInputElement>('radio', { name: 'Open' }).disabled,
  ).toBe(true)
})

test('does not offer to delete a state that tasks are in', async () => {
  const { section } = await open({
    'GET /api/task-states': [openState, { ...inProgress, taskCount: 2 }, done],
  })

  expect(button('Delete In progress').disabled).toBe(true)
  expect(section.getByText('2 tasks')).toBeTruthy()
})

test('asks before it deletes a state, then moves the focus on', async () => {
  let states = [openState, inProgress, review, done]
  const { user, section } = await open({
    'GET /api/task-states': () => states,
    'DELETE /api/task-states/key-progress': () => {
      states = [openState, review, done]
    },
  })
  await user.click(button('Delete In progress'))
  expect(
    screen.getByRole('dialog', { name: 'Delete In progress?' }),
  ).toBeTruthy()
  await user.click(button('Delete state'))

  await waitFor(() =>
    expect(document.activeElement).toBe(button('Edit Review')),
  )
  expect(section.getAllByRole('listitem')).toHaveLength(3)
  expect(screen.getByText('In progress deleted')).toBeTruthy()
})

test('says why a state cannot be deleted by now', async () => {
  const { user } = await open({
    'DELETE /api/task-states/key-progress': refusal(409, 'last_done'),
  })
  await user.click(button('Delete In progress'))
  await user.click(button('Delete state'))

  expect((await screen.findByRole('alert')).textContent).toContain(
    'at least one done state',
  )
})

test('offers a retry when the server does not answer', async () => {
  const answers: Record<string, unknown> = {
    'GET /api/me': anna,
    'GET /api/projects': [website],
    'GET /api/task-types': [],
    'GET /api/task-states': noAnswer,
  }
  mockBackend(answers)
  const { user } = openApp('/projects/key-web/settings')
  expect((await screen.findByRole('alert')).textContent).toContain(
    'Could not load the task states',
  )

  answers['GET /api/task-states'] = [openState, done]
  await user.click(button('Try again'))
  expect(
    await screen.findByRole('region', { name: 'Task states' }),
  ).toBeTruthy()
})
