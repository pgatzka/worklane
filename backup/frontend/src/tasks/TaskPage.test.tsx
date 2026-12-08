import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import type { Project } from '../projects/api.ts'
import type { TaskState } from '../taskStates/api.ts'
import type { TaskType } from '../taskTypes/api.ts'
import type { Assignee } from './api.ts'
import type { TaskDetail } from './api.ts'
import TaskPage from './TaskPage.tsx'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  window.location.hash = ''
})

const website: Project = {
  id: 'p1',
  key: 'WEB',
  name: 'Website',
  description: '',
  favorite: false,
  createdAt: '2026-12-08T10:00:00.000Z',
}

const taskType: TaskType = {
  id: 't1',
  projectId: 'p1',
  name: 'Task',
  description: '',
  color: 'blue',
  icon: 'square-check',
  taskCount: 1,
  // A task can be finished, but not opened again.
  workflow: {
    startStateId: 's1',
    stateIds: ['s1', 's2'],
    transitions: [{ fromStateId: 's1', toStateId: 's2', description: '' }],
  },
}
const bugType: TaskType = {
  ...taskType,
  id: 't2',
  name: 'Bug',
  color: 'red',
  icon: 'bug',
}

const open: TaskState = {
  id: 's1',
  projectId: 'p1',
  name: 'Open',
  description: '',
  type: 'open',
  taskCount: 1,
}
const done: TaskState = { ...open, id: 's2', name: 'Done', type: 'done' }

const report: TaskDetail = {
  id: '1',
  key: 'WEB-1',
  projectId: 'p1',
  typeId: 't1',
  stateId: 's1',
  title: 'Write the report',
  description: 'For the monthly review',
  assigneeId: null,
  createdAt: '2026-12-08T10:00:00.000Z',
  createdBy: { id: 'u1', username: 'ada' },
  updatedAt: '2026-12-08T11:00:00.000Z',
  updatedBy: null,
}

const ada: Assignee = {
  id: 'u1',
  username: 'ada',
  active: true,
  avatarIcon: 'user',
  avatarColor: 'blue',
}
const grace: Assignee = { ...ada, id: 'u2', username: 'grace', active: false }

type Reply = () => Response

// Answers the requests of the page and returns what it sent to change or
// delete the task, as "METHOD body".
function stubApi({
  task = () => Response.json(report),
  change = () => new Response(null, { status: 500 }),
  remove = () => new Response(null, { status: 500 }),
}: { task?: Reply; change?: Reply; remove?: Reply } = {}) {
  const sent: string[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url.startsWith('/api/task-types')) {
        return Response.json([taskType, bugType])
      }
      if (url === '/api/assignees') {
        return Response.json([ada, grace])
      }
      if (url.startsWith('/api/task-states')) {
        return Response.json([open, done])
      }
      if (init?.method === 'PATCH') {
        sent.push(`PATCH ${String(init.body)}`)
        return change()
      }
      if (init?.method === 'DELETE') {
        sent.push('DELETE')
        return remove()
      }
      return task()
    }),
  )
  return sent
}

function renderPage() {
  render(<TaskPage project={website} taskId="1" />)
  return screen.findByRole('heading', { name: 'Write the report' })
}

test('shows the task and its fields', async () => {
  stubApi()

  await renderPage()

  expect(screen.getByText('For the monthly review')).toBeTruthy()
  expect(screen.getByText('WEB-1')).toBeTruthy()
  expect((screen.getByLabelText('State') as HTMLSelectElement).value).toBe('s1')
  expect((screen.getByLabelText('Type') as HTMLSelectElement).value).toBe('t1')
  expect(screen.getByText('by ada')).toBeTruthy()
  expect(screen.getByText('by the system')).toBeTruthy()
  expect(
    screen.getAllByRole('link', { name: 'Website' })[0].getAttribute('href'),
  ).toBe('#projects/p1')
})

test('says that there is no such task', async () => {
  stubApi({ task: () => new Response(null, { status: 404 }) })

  render(<TaskPage project={website} taskId="1" />)

  expect(
    await screen.findByRole('heading', { name: 'Task not found' }),
  ).toBeTruthy()
})

test('does not show a task under another project', async () => {
  stubApi({ task: () => Response.json({ ...report, projectId: 'p2' }) })

  render(<TaskPage project={website} taskId="1" />)

  expect(
    await screen.findByRole('heading', { name: 'Task not found' }),
  ).toBeTruthy()
})

test('loads the task again after a failure', async () => {
  stubApi({ task: () => new Response(null, { status: 500 }) })
  render(<TaskPage project={website} taskId="1" />)
  await screen.findByText('Could not load the task')
  stubApi()

  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))

  expect(
    await screen.findByRole('heading', { name: 'Write the report' }),
  ).toBeTruthy()
})

test('moves the task to a state its workflow allows', async () => {
  const sent = stubApi({
    change: () => Response.json({ ...report, stateId: 's2' }),
  })
  await renderPage()

  fireEvent.change(screen.getByLabelText('State'), { target: { value: 's2' } })

  await screen.findByRole('option', { name: 'Done', selected: true })
  expect(sent).toEqual(['PATCH {"stateId":"s2"}'])
  // Nothing leads on from Done.
  expect(screen.queryByRole('option', { name: 'Open' })).toBeNull()
})

test('keeps the state and says so when the move fails', async () => {
  stubApi()
  await renderPage()

  fireEvent.change(screen.getByLabelText('State'), { target: { value: 's2' } })

  expect(await screen.findByText('Could not change the state')).toBeTruthy()
  expect((screen.getByLabelText('State') as HTMLSelectElement).value).toBe('s1')
})

test('gives the task another type', async () => {
  const sent = stubApi({
    change: () => Response.json({ ...report, typeId: 't2' }),
  })
  await renderPage()

  fireEvent.change(screen.getByLabelText('Type'), { target: { value: 't2' } })

  await screen.findByRole('option', { name: 'Bug', selected: true })
  expect(sent).toEqual(['PATCH {"typeId":"t2"}'])
})

test('edits the title and the description', async () => {
  const sent = stubApi({
    change: () =>
      Response.json({ ...report, title: 'Send the report', description: '' }),
  })
  await renderPage()

  fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
  fireEvent.change(screen.getByLabelText('Title'), {
    target: { value: 'Send the report' },
  })
  fireEvent.change(screen.getByLabelText(/Description/), {
    target: { value: '' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))

  expect(
    await screen.findByRole('heading', { name: 'Send the report' }),
  ).toBeTruthy()
  expect(sent).toEqual(['PATCH {"title":"Send the report","description":""}'])
  expect(screen.queryByRole('form', { name: 'Edit the task' })).toBeNull()
  expect(screen.getByText('This task has no description yet.')).toBeTruthy()
})

test('does not save an empty title', async () => {
  const sent = stubApi()
  await renderPage()

  fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
  fireEvent.change(screen.getByLabelText('Title'), { target: { value: ' ' } })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))

  expect(await screen.findByText('Enter a title.')).toBeTruthy()
  expect(sent).toEqual([])
})

test('keeps the form open when saving fails', async () => {
  stubApi()
  await renderPage()

  fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
  fireEvent.change(screen.getByLabelText('Title'), {
    target: { value: 'Send the report' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))

  expect(await screen.findByText('Could not save the task')).toBeTruthy()
  expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe(
    'Send the report',
  )
})

test('drops the changes when editing is cancelled', async () => {
  const sent = stubApi()
  await renderPage()

  fireEvent.click(screen.getByRole('button', { name: 'Edit' }))
  fireEvent.change(screen.getByLabelText('Title'), {
    target: { value: 'Send the report' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Cancel' }))

  expect(screen.getByRole('heading', { name: 'Write the report' })).toBeTruthy()
  expect(sent).toEqual([])
})

test('deletes the task after a confirmation and opens its project', async () => {
  const sent = stubApi({ remove: () => new Response(null, { status: 204 }) })
  await renderPage()

  fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
  expect(sent).toEqual([])
  fireEvent.click(screen.getByRole('button', { name: 'Delete task' }))

  await vi.waitFor(() => expect(window.location.hash).toBe('#projects/p1'))
  expect(sent).toEqual(['DELETE'])
})

test('keeps the task when the delete is not confirmed', async () => {
  const sent = stubApi()
  await renderPage()

  fireEvent.click(screen.getByRole('button', { name: 'Delete' }))
  fireEvent.click(screen.getByRole('button', { name: 'Keep it' }))

  expect(screen.queryByRole('button', { name: 'Delete task' })).toBeNull()
  expect(sent).toEqual([])
})

test('is assigned to nobody at first and offers the active accounts', async () => {
  stubApi()

  await renderPage()

  const picker = screen.getByLabelText('Assignee') as HTMLSelectElement
  expect(picker.value).toBe('')
  expect([...picker.options].map((option) => option.text)).toEqual([
    'Unassigned',
    'ada',
  ])
})

test('assigns the task and takes the assignment away again', async () => {
  const sent = stubApi({
    change: () => Response.json({ ...report, assigneeId: 'u1' }),
  })
  await renderPage()

  fireEvent.change(screen.getByLabelText('Assignee'), {
    target: { value: 'u1' },
  })

  await screen.findByRole('option', { name: 'ada', selected: true })
  stubApi({ change: () => Response.json(report) }).push(...sent)
  fireEvent.change(screen.getByLabelText('Assignee'), { target: { value: '' } })

  await screen.findByRole('option', { name: 'Unassigned', selected: true })
  expect(sent).toEqual(['PATCH {"assigneeId":"u1"}'])
})

test('keeps showing an assignee whose account is not active', async () => {
  stubApi({ task: () => Response.json({ ...report, assigneeId: 'u2' }) })

  await renderPage()

  expect(
    screen.getByRole('option', { name: 'grace (inactive)', selected: true }),
  ).toBeTruthy()
})

test('says so when the assignee cannot be changed', async () => {
  stubApi()
  await renderPage()

  fireEvent.change(screen.getByLabelText('Assignee'), {
    target: { value: 'u1' },
  })

  expect(await screen.findByText('Could not change the assignee')).toBeTruthy()
  expect((screen.getByLabelText('Assignee') as HTMLSelectElement).value).toBe(
    '',
  )
})
