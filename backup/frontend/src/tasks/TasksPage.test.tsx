import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import type { Project } from '../projects/api.ts'
import type { TaskState } from '../taskStates/api.ts'
import type { TaskType } from '../taskTypes/api.ts'
import type { Assignee } from './api.ts'
import type { Task } from './api.ts'
import TasksPage, { TaskBoard } from './TasksPage.tsx'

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
const app: Project = { ...website, id: 'p2', key: 'APP', name: 'App' }

const taskOfWebsite: TaskType = {
  id: 't1',
  projectId: 'p1',
  name: 'Task',
  description: '',
  color: 'blue',
  icon: 'square-check',
  taskCount: 0,
  // A task can be finished, but not opened again.
  workflow: {
    startStateId: 's1',
    stateIds: ['s1', 's2'],
    transitions: [{ fromStateId: 's1', toStateId: 's2', description: '' }],
  },
}
const bugOfWebsite: TaskType = {
  ...taskOfWebsite,
  id: 't2',
  name: 'Bug',
  color: 'red',
  icon: 'bug',
}
const taskOfApp: TaskType = {
  ...taskOfWebsite,
  id: 't3',
  projectId: 'p2',
  workflow: {
    startStateId: 's3',
    stateIds: ['s3', 's4'],
    transitions: [{ fromStateId: 's3', toStateId: 's4', description: '' }],
  },
}

const openOfWebsite: TaskState = {
  id: 's1',
  projectId: 'p1',
  name: 'Open',
  description: '',
  type: 'open',
  taskCount: 0,
}
const doneOfWebsite: TaskState = {
  ...openOfWebsite,
  id: 's2',
  name: 'Done',
  type: 'done',
}
const openOfApp: TaskState = { ...openOfWebsite, id: 's3', projectId: 'p2' }
const doneOfApp: TaskState = { ...doneOfWebsite, id: 's4', projectId: 'p2' }

const report: Task = {
  id: '1',
  key: 'WEB-1',
  projectId: 'p1',
  typeId: 't1',
  stateId: 's1',
  title: 'Write the report',
  description: 'For the monthly review',
  assigneeId: null,
  createdAt: '2026-12-08T10:00:00.000Z',
}

const ada: Assignee = {
  id: 'u1',
  username: 'ada',
  active: true,
  avatarIcon: 'user',
  avatarColor: 'blue',
}

type Reply = () => Response | Promise<Response>

// The addresses that the tasks were loaded from since the last stubApi.
let listed: string[] = []

// What was sent to move tasks since the last stubApi, as "task stateId".
let moved: string[] = []

// Answers GET and POST /api/tasks and records what was posted. The task
// types and states are those given, of whichever project they are asked
// for. `move` answers a PATCH of a task.
function stubApi({
  list,
  create,
  move,
  types = [taskOfWebsite, taskOfApp],
}: {
  list: Reply
  create?: Reply
  move?: Reply
  types?: TaskType[]
}) {
  const posted: unknown[] = []
  const states = [openOfWebsite, doneOfWebsite, openOfApp, doneOfApp]
  listed = []
  moved = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method === 'PATCH') {
        const { stateId } = JSON.parse(String(init.body))
        moved.push(`${url.replace('/api/tasks/', '')} ${stateId}`)
        return (move ?? (() => new Response(null, { status: 500 })))()
      }
      if (url === '/api/assignees') {
        return Response.json([ada])
      }
      if (url.startsWith('/api/task-states')) {
        const projectId = new URL(url, 'http://test').searchParams.get(
          'projectId',
        )
        return Response.json(
          states.filter((each) => !projectId || each.projectId === projectId),
        )
      }
      if (init?.method === 'POST') {
        posted.push(JSON.parse(String(init.body)))
        return (create ?? (() => new Response(null, { status: 500 })))()
      }
      if (url.startsWith('/api/task-types')) {
        const projectId = new URL(url, 'http://test').searchParams.get(
          'projectId',
        )
        return Response.json(
          types.filter((type) => !projectId || type.projectId === projectId),
        )
      }
      listed.push(url)
      return list()
    }),
  )
  return posted
}

function fillAndSubmit(title: string, description = '') {
  fireEvent.change(screen.getByLabelText('Title'), {
    target: { value: title },
  })
  fireEvent.change(screen.getByLabelText(/Description/), {
    target: { value: description },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Create task' }))
}

test('shows the tasks from the server', async () => {
  stubApi({ list: () => Response.json([report]) })

  render(<TasksPage projects={[website]} />)

  expect(
    await screen.findByRole('heading', { name: 'Write the report' }),
  ).toBeTruthy()
  expect(screen.getByText('WEB-1')).toBeTruthy()
  expect(screen.getByText('For the monthly review')).toBeTruthy()
})

test('says how to start when there are no tasks', async () => {
  stubApi({ list: () => Response.json([]) })

  render(<TasksPage projects={[website]} />)

  expect(await screen.findByText('No tasks yet')).toBeTruthy()
})

test('creates a task, shows it and clears the form', async () => {
  const posted = stubApi({
    list: () => Response.json([]),
    create: () => Response.json(report, { status: 201 }),
  })
  render(<TasksPage projects={[website]} />)
  await screen.findByText('No tasks yet')

  fillAndSubmit('Write the report', 'For the monthly review')

  expect(
    await screen.findByRole('heading', { name: 'Write the report' }),
  ).toBeTruthy()
  expect(posted).toEqual([
    {
      projectId: 'p1',
      typeId: 't1',
      title: 'Write the report',
      description: 'For the monthly review',
    },
  ])
  expect(screen.queryByText('No tasks yet')).toBeNull()
  expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe('')
})

test('shows the project of each task with a link to it', async () => {
  stubApi({ list: () => Response.json([report]) })

  render(<TasksPage projects={[website, app]} />)

  const link = await screen.findByRole('link', { name: 'Website' })
  expect(link.getAttribute('href')).toBe('#projects/p1')
})

test('asks for a project when there are several to choose from', async () => {
  const posted = stubApi({
    list: () => Response.json([]),
    create: () =>
      Response.json({ ...report, projectId: 'p2' }, { status: 201 }),
  })
  render(<TasksPage projects={[website, app]} />)
  await screen.findByText('No tasks yet')

  fillAndSubmit('Write the report')

  expect(screen.getByText('Choose a project.')).toBeTruthy()
  expect(posted).toEqual([])

  fireEvent.change(screen.getByLabelText(/^Project/), {
    target: { value: 'p2' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Create task' }))

  await screen.findByRole('heading', { name: 'Write the report' })
  expect(posted).toEqual([
    {
      projectId: 'p2',
      typeId: 't3',
      title: 'Write the report',
      description: '',
    },
  ])
})

test('shows the type of each task', async () => {
  stubApi({
    list: () => Response.json([{ ...report, typeId: 't2' }]),
    types: [taskOfWebsite, bugOfWebsite],
  })

  render(<TasksPage projects={[website]} />)

  expect(await screen.findByRole('img', { name: 'Bug' })).toBeTruthy()
})

test('asks for a type when the project has several', async () => {
  const posted = stubApi({
    list: () => Response.json([]),
    create: () => Response.json({ ...report, typeId: 't2' }, { status: 201 }),
    types: [taskOfWebsite, bugOfWebsite],
  })
  render(<TasksPage projects={[website]} />)
  await screen.findByText('No tasks yet')

  fillAndSubmit('Write the report')

  expect(screen.getByText('Choose a type.')).toBeTruthy()
  expect(posted).toEqual([])

  fireEvent.change(screen.getByLabelText(/^Type/), { target: { value: 't2' } })
  fireEvent.click(screen.getByRole('button', { name: 'Create task' }))

  await screen.findByRole('heading', { name: 'Write the report' })
  expect(posted).toEqual([
    {
      projectId: 'p1',
      typeId: 't2',
      title: 'Write the report',
      description: '',
    },
  ])
})

test('sends to the settings when the project has no types', async () => {
  stubApi({ list: () => Response.json([]), types: [] })
  render(<TasksPage projects={[website]} />)
  await screen.findByText('No tasks yet')

  const link = screen.getByRole('link', { name: 'Add one in its settings' })
  expect(link.getAttribute('href')).toBe('#projects/p1/settings')
  const create = screen.getByRole('button', { name: 'Create task' })
  expect((create as HTMLButtonElement).disabled).toBe(true)
})

test('sends to the projects when there is none to put a task into', async () => {
  stubApi({ list: () => Response.json([]) })

  render(<TasksPage projects={[]} />)

  expect(await screen.findByText('Create a project first')).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Create task' })).toBeNull()
})

test('shows only the tasks of a project and adds to it without asking', async () => {
  const posted = stubApi({
    list: () => Response.json([]),
    create: () =>
      Response.json({ ...report, projectId: 'p2' }, { status: 201 }),
  })
  render(<TaskBoard projects={[website, app]} project={app} />)
  await screen.findByText('No tasks yet')

  expect(screen.queryByLabelText('Project')).toBeNull()
  fillAndSubmit('Write the report')

  await screen.findByRole('heading', { name: 'Write the report' })
  expect(listed).toEqual(['/api/tasks?projectId=p2'])
  expect(posted).toEqual([
    {
      projectId: 'p2',
      typeId: 't3',
      title: 'Write the report',
      description: '',
    },
  ])
  // Inside a project, its name on every task would only repeat itself.
  expect(screen.queryByRole('link', { name: 'App' })).toBeNull()
})

test('asks for a title instead of sending an empty one', async () => {
  const posted = stubApi({ list: () => Response.json([]) })
  render(<TasksPage projects={[website]} />)
  await screen.findByText('No tasks yet')

  fillAndSubmit('   ')

  expect(screen.getByText('Enter a title.')).toBeTruthy()
  expect(posted).toEqual([])
})

test('keeps the input when saving fails', async () => {
  stubApi({ list: () => Response.json([]) })
  render(<TasksPage projects={[website]} />)
  await screen.findByText('No tasks yet')

  fillAndSubmit('Write the report')

  expect(await screen.findByText('Could not save the task')).toBeTruthy()
  expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe(
    'Write the report',
  )
})

test('offers a retry when the tasks cannot be loaded', async () => {
  let online = false
  stubApi({
    list: () =>
      online ? Response.json([report]) : new Response(null, { status: 500 }),
  })
  render(<TasksPage projects={[website]} />)
  await screen.findByText('Could not load the tasks')

  online = true
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))

  expect(
    await screen.findByRole('heading', { name: 'Write the report' }),
  ).toBeTruthy()
})

test('does not send a state with a new task', async () => {
  const posted = stubApi({
    list: () => Response.json([]),
    create: () => Response.json(report, { status: 201 }),
  })
  render(<TasksPage projects={[website]} />)
  await screen.findByText('No tasks yet')

  fillAndSubmit('First')

  await vi.waitFor(() => expect(posted).toHaveLength(1))
  expect(posted[0]).not.toHaveProperty('stateId')
  expect(screen.queryByLabelText('State')).toBeNull()
})

test('offers only the states that the workflow lets a task move to', async () => {
  stubApi({
    list: () =>
      Response.json([
        report,
        { ...report, id: '2', title: 'Old', stateId: 's2' },
      ]),
  })
  render(<TasksPage projects={[website]} />)
  const values = (select: HTMLSelectElement) =>
    [...select.options].map((option) => option.value)

  expect(
    values(await screen.findByLabelText('State of Write the report')),
  ).toEqual(['s1', 's2'])
  expect(values(screen.getByLabelText('State of Old'))).toEqual(['s2'])
})

test('moves a task to the state that is chosen for it', async () => {
  stubApi({
    list: () => Response.json([report]),
    move: () => Response.json({ ...report, stateId: 's2' }),
  })
  render(<TasksPage projects={[website]} />)
  const state = await screen.findByLabelText<HTMLSelectElement>(
    'State of Write the report',
  )

  expect(state.value).toBe('s1')
  fireEvent.change(state, { target: { value: 's2' } })

  expect(state.value).toBe('s2')
  await vi.waitFor(() => expect(moved).toEqual(['1 s2']))
  expect(screen.queryByRole('alert')).toBeNull()
})

test('shows the old state again when a task cannot be moved', async () => {
  stubApi({ list: () => Response.json([report]) })
  render(<TasksPage projects={[website]} />)
  const state = await screen.findByLabelText<HTMLSelectElement>(
    'State of Write the report',
  )

  fireEvent.change(state, { target: { value: 's2' } })

  expect(await screen.findByText('Could not change the state')).toBeTruthy()
  expect(state.value).toBe('s1')
})

test('links each task to its own page', async () => {
  stubApi({ list: () => Response.json([report]) })

  render(<TasksPage projects={[website]} />)

  const link = await screen.findByRole('link', { name: 'Write the report' })
  expect(link.getAttribute('href')).toBe('#projects/p1/tasks/1')
})

test('shows who a task is assigned to', async () => {
  stubApi({ list: () => Response.json([{ ...report, assigneeId: 'u1' }]) })

  render(<TasksPage projects={[website]} />)

  expect(await screen.findByTitle('Assigned to ada')).toBeTruthy()
})
