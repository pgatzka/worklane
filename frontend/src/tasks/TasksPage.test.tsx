import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import type { Project } from '../projects/api.ts'
import type { TaskType } from '../taskTypes/api.ts'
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
  color: 'blue',
  icon: 'square-check',
  taskCount: 0,
}
const bugOfWebsite: TaskType = {
  ...taskOfWebsite,
  id: 't2',
  name: 'Bug',
  color: 'red',
  icon: 'bug',
}
const taskOfApp: TaskType = { ...taskOfWebsite, id: 't3', projectId: 'p2' }

const report: Task = {
  id: '1',
  projectId: 'p1',
  typeId: 't1',
  title: 'Write the report',
  description: 'For the monthly review',
  createdAt: '2026-12-08T10:00:00.000Z',
}

type Reply = () => Response | Promise<Response>

// The addresses that the tasks were loaded from since the last stubApi.
let listed: string[] = []

// Answers GET and POST /api/tasks and records what was posted. The task
// types are those given, of whichever project they are asked for.
function stubApi({
  list,
  create,
  types = [taskOfWebsite, taskOfApp],
}: {
  list: Reply
  create?: Reply
  types?: TaskType[]
}) {
  const posted: unknown[] = []
  listed = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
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
