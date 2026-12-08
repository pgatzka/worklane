import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import type { Task } from './api.ts'
import TasksPage from './TasksPage.tsx'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const report: Task = {
  id: '1',
  title: 'Write the report',
  description: 'For the monthly review',
  createdAt: '2026-12-08T10:00:00.000Z',
}

type Reply = () => Response | Promise<Response>

// Answers GET and POST /api/tasks and records what was posted.
function stubApi({ list, create }: { list: Reply; create?: Reply }) {
  const posted: unknown[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        posted.push(JSON.parse(String(init.body)))
        return (create ?? (() => new Response(null, { status: 500 })))()
      }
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

  render(<TasksPage />)

  expect(
    await screen.findByRole('heading', { name: 'Write the report' }),
  ).toBeTruthy()
  expect(screen.getByText('For the monthly review')).toBeTruthy()
})

test('says how to start when there are no tasks', async () => {
  stubApi({ list: () => Response.json([]) })

  render(<TasksPage />)

  expect(await screen.findByText('No tasks yet')).toBeTruthy()
})

test('creates a task, shows it and clears the form', async () => {
  const posted = stubApi({
    list: () => Response.json([]),
    create: () => Response.json(report, { status: 201 }),
  })
  render(<TasksPage />)
  await screen.findByText('No tasks yet')

  fillAndSubmit('Write the report', 'For the monthly review')

  expect(
    await screen.findByRole('heading', { name: 'Write the report' }),
  ).toBeTruthy()
  expect(posted).toEqual([
    { title: 'Write the report', description: 'For the monthly review' },
  ])
  expect(screen.queryByText('No tasks yet')).toBeNull()
  expect((screen.getByLabelText('Title') as HTMLInputElement).value).toBe('')
})

test('asks for a title instead of sending an empty one', async () => {
  const posted = stubApi({ list: () => Response.json([]) })
  render(<TasksPage />)
  await screen.findByText('No tasks yet')

  fillAndSubmit('   ')

  expect(screen.getByText('Enter a title.')).toBeTruthy()
  expect(posted).toEqual([])
})

test('keeps the input when saving fails', async () => {
  stubApi({ list: () => Response.json([]) })
  render(<TasksPage />)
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
  render(<TasksPage />)
  await screen.findByText('Could not load the tasks')

  online = true
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))

  expect(
    await screen.findByRole('heading', { name: 'Write the report' }),
  ).toBeTruthy()
})
