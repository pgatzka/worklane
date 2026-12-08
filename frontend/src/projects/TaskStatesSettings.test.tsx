import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import type { TaskState } from '../taskStates/api.ts'
import type { Project } from './api.ts'
import TaskStatesSettings from './TaskStatesSettings.tsx'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const website: Project = {
  id: 'p1',
  key: 'WEB',
  name: 'Website',
  description: '',
  favorite: false,
  createdAt: '2026-12-08T10:00:00.000Z',
}

const open: TaskState = {
  id: 's1',
  projectId: 'p1',
  name: 'To do',
  type: 'open',
  isDefault: true,
  taskCount: 2,
}
const backlog: TaskState = {
  ...open,
  id: 's4',
  name: 'Backlog',
  isDefault: false,
  taskCount: 0,
}
const doing: TaskState = {
  ...backlog,
  id: 's2',
  name: 'Doing',
  type: 'in_progress',
}
const done: TaskState = { ...backlog, id: 's3', name: 'Shipped', type: 'done' }
const review: TaskState = { ...doing, id: 's5', name: 'In review' }

type Call = { route: string; body: unknown }
type Routes = Record<string, (body: unknown) => Response>

// Answers each "METHOD /path" with its reply, and 500 for the others.
function stubApi(routes: Routes) {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const route = `${init?.method ?? 'GET'} ${url}`
      const body = init?.body ? JSON.parse(String(init.body)) : undefined
      if (init?.method) {
        calls.push({ route, body })
      }
      return routes[route]?.(body) ?? new Response(null, { status: 500 })
    }),
  )
  return calls
}

const LIST = 'GET /api/task-states?projectId=p1'

function row(name: string) {
  const item = screen.getByText(name).closest('li')
  if (!item) {
    throw new Error(`No row for ${name}`)
  }
  return within(item)
}

function button(name: string) {
  return screen.getByRole<HTMLButtonElement>('button', { name })
}

test('lists the states with what they count as and the default', async () => {
  stubApi({ [LIST]: () => Response.json([open, doing, done]) })
  render(<TaskStatesSettings project={website} />)

  expect(await screen.findByText('Doing')).toBeTruthy()
  expect(row('Doing').getByText('In progress')).toBeTruthy()
  expect(row('To do').getByText('Default')).toBeTruthy()
  expect(row('To do').getByText('2 tasks')).toBeTruthy()
  expect(row('Shipped').queryByText('Default')).toBeNull()
})

test('adds a task state with the chosen type', async () => {
  const calls = stubApi({
    [LIST]: () => Response.json([open, doing, done]),
    'POST /api/task-states': () => Response.json(review, { status: 201 }),
  })
  render(<TaskStatesSettings project={website} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Add state' }))

  const form = screen.getByRole('form', { name: 'Add a task state' })
  fireEvent.change(screen.getByLabelText('Name'), {
    target: { value: 'In review' },
  })
  fireEvent.click(within(form).getByRole('button', { name: 'Done' }))
  fireEvent.click(within(form).getByRole('button', { name: 'In progress' }))
  fireEvent.submit(form)

  expect(await screen.findByText('In review')).toBeTruthy()
  expect(calls).toEqual([
    {
      route: 'POST /api/task-states',
      body: { projectId: 'p1', name: 'In review', type: 'in_progress' },
    },
  ])
  expect(screen.queryByRole('form', { name: 'Add a task state' })).toBeNull()
})

test('asks for a name instead of sending an empty one', async () => {
  const calls = stubApi({ [LIST]: () => Response.json([open, done]) })
  render(<TaskStatesSettings project={website} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Add state' }))

  fireEvent.submit(screen.getByRole('form', { name: 'Add a task state' }))

  expect(screen.getByText('Enter a name.')).toBeTruthy()
  expect(calls).toEqual([])
})

test('says so when the project has a state with the name', async () => {
  stubApi({
    [LIST]: () => Response.json([open, done]),
    'POST /api/task-states': () =>
      Response.json({ code: 'name_taken' }, { status: 409 }),
  })
  render(<TaskStatesSettings project={website} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Add state' }))
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'done' } })

  fireEvent.submit(screen.getByRole('form', { name: 'Add a task state' }))

  expect(
    await screen.findByText(/This project has a state with this name/),
  ).toBeTruthy()
})

test('changes a task state and puts it where it belongs', async () => {
  const closed = { ...doing, name: 'Closed', type: 'done' }
  const calls = stubApi({
    [LIST]: () => Response.json([open, doing, done]),
    'PATCH /api/task-states/s2': () => Response.json(closed),
  })
  render(<TaskStatesSettings project={website} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Edit Doing' }))

  const form = screen.getByRole('form', { name: 'Edit Doing' })
  fireEvent.change(screen.getByLabelText('Name'), {
    target: { value: 'Closed' },
  })
  fireEvent.click(within(form).getByRole('button', { name: 'Done' }))
  fireEvent.submit(form)

  expect(await screen.findByText('Closed')).toBeTruthy()
  expect(calls).toEqual([
    {
      route: 'PATCH /api/task-states/s2',
      body: { name: 'Closed', type: 'done' },
    },
  ])
  const names = screen
    .getAllByRole('listitem')
    .map((item) => item.querySelector('.settings-item-name')?.firstChild)
    .map((node) => node?.textContent)
  expect(names).toEqual(['To do', 'Closed', 'Shipped'])
})

test.each([
  ['the default state', 'To do', /New tasks get this state, so it stays open/],
  ['the only done state', 'Shipped', /This is the only done state/],
])('keeps the type of %s', async (_name, state, reason) => {
  stubApi({ [LIST]: () => Response.json([open, doing, done]) })
  render(<TaskStatesSettings project={website} />)
  fireEvent.click(await screen.findByRole('button', { name: `Edit ${state}` }))

  const form = within(screen.getByRole('form', { name: `Edit ${state}` }))
  const choices = form
    .getAllByRole<HTMLButtonElement>('button')
    .filter((each) => each.hasAttribute('aria-pressed'))

  expect(form.getByText(reason)).toBeTruthy()
  expect(choices.filter((each) => !each.disabled)).toHaveLength(1)
})

test('does not offer to delete a state that the project needs', async () => {
  stubApi({ [LIST]: () => Response.json([backlog, open, doing, done]) })
  render(<TaskStatesSettings project={website} />)
  await screen.findByText('Doing')

  expect(button('Delete To do').disabled).toBe(true)
  expect(button('Delete Shipped').disabled).toBe(true)
  expect(button('Delete Backlog').disabled).toBe(false)
  expect(button('Delete Doing').disabled).toBe(false)
})

test('does not offer to delete a state that tasks are in', async () => {
  stubApi({
    [LIST]: () => Response.json([open, { ...doing, taskCount: 1 }, done]),
  })
  render(<TaskStatesSettings project={website} />)
  await screen.findByText('Doing')

  expect(button('Delete Doing').disabled).toBe(true)
})

test('deletes a task state', async () => {
  const calls = stubApi({
    [LIST]: () => Response.json([open, doing, done]),
    'DELETE /api/task-states/s2': () => new Response(null, { status: 204 }),
  })
  render(<TaskStatesSettings project={website} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Delete Doing' }))

  await vi.waitFor(() => expect(screen.queryByText('Doing')).toBeNull())
  expect(calls.map((call) => call.route)).toEqual([
    'DELETE /api/task-states/s2',
  ])
})

test('says so when a state cannot be deleted by now', async () => {
  stubApi({
    [LIST]: () => Response.json([open, doing, done]),
    'DELETE /api/task-states/s2': () =>
      Response.json({ code: 'in_use' }, { status: 409 }),
  })
  render(<TaskStatesSettings project={website} />)
  fireEvent.click(await screen.findByRole('button', { name: 'Delete Doing' }))

  expect(
    await screen.findByText('Could not delete the task state'),
  ).toBeTruthy()
  expect(screen.getByText('Doing')).toBeTruthy()
})

test('makes another open state the default', async () => {
  const calls = stubApi({
    [LIST]: () => Response.json([backlog, open, doing, done]),
    'POST /api/task-states/s4/make-default': () =>
      Response.json({ ...backlog, isDefault: true }),
  })
  render(<TaskStatesSettings project={website} />)
  fireEvent.click(
    await screen.findByRole('button', { name: 'Make Backlog the default' }),
  )

  expect(await row('Backlog').findByText('Default')).toBeTruthy()
  expect(row('To do').queryByText('Default')).toBeNull()
  expect(button('Make To do the default')).toBeTruthy()
  expect(calls.map((call) => call.route)).toEqual([
    'POST /api/task-states/s4/make-default',
  ])
})

test('offers the default only for open states', async () => {
  stubApi({ [LIST]: () => Response.json([backlog, open, doing, done]) })
  render(<TaskStatesSettings project={website} />)
  await screen.findByText('Doing')

  expect(
    screen
      .getAllByRole('button', { name: /^Make .* the default$/ })
      .map((each) => each.getAttribute('aria-label')),
  ).toEqual(['Make Backlog the default'])
})

test('offers a retry when the task states cannot be loaded', async () => {
  const routes: Routes = {}
  stubApi(routes)
  render(<TaskStatesSettings project={website} />)
  await screen.findByText('Could not load the task states')

  routes[LIST] = () => Response.json([open, done])
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))

  expect(await screen.findByText('To do')).toBeTruthy()
})
