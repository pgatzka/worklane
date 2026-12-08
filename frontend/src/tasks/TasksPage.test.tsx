import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import type { Project } from '../projects/api.ts'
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

const report: Task = {
  id: '1',
  projectId: 'p1',
  title: 'Write the report',
  description: 'For the monthly review',
  createdAt: '2026-12-08T10:00:00.000Z',
}

type Reply = () => Response | Promise<Response>

// The addresses that the tasks were loaded from since the last stubApi.
let listed: string[] = []

// Answers GET and POST /api/tasks and records what was posted.
function stubApi({ list, create }: { list: Reply; create?: Reply }) {
  const posted: unknown[] = []
  listed = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        posted.push(JSON.parse(String(init.body)))
        return (create ?? (() => new Response(null, { status: 500 })))()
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
    { projectId: 'p2', title: 'Write the report', description: '' },
  ])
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
    { projectId: 'p2', title: 'Write the report', description: '' },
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
