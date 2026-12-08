import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import type { TaskType } from '../taskTypes/api.ts'
import type { Project } from './api.ts'
import ProjectSettingsPage from './ProjectSettingsPage.tsx'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const website: Project = {
  id: 'p1',
  key: 'WEB',
  name: 'Website',
  description: 'The relaunch',
  favorite: false,
  createdAt: '2026-12-08T10:00:00.000Z',
}

const task: TaskType = {
  id: 't1',
  projectId: 'p1',
  name: 'Task',
  description: 'Something to do.',
  color: 'blue',
  icon: 'square-check',
  taskCount: 2,
  workflow: { startStateId: 's1', stateIds: ['s1', 's2'], transitions: [] },
}
const bug: TaskType = {
  ...task,
  id: 't2',
  name: 'Bug',
  description: '',
  color: 'red',
  icon: 'bug',
  taskCount: 0,
}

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

const LIST = 'GET /api/task-types?projectId=p1'

function renderPage(project: Project | undefined = website) {
  const onChanged = vi.fn()
  render(<ProjectSettingsPage project={project} onChanged={onChanged} />)
  return { onChanged }
}

test('saves a changed description and hands the project on', async () => {
  const changed = { ...website, description: 'The new site' }
  const calls = stubApi({
    [LIST]: () => Response.json([task]),
    'PATCH /api/projects/p1': () => Response.json(changed),
  })
  const { onChanged } = renderPage()
  const save = screen.getByRole('button', { name: 'Save' }) as HTMLButtonElement
  expect(save.disabled).toBe(true)

  fireEvent.change(screen.getByLabelText(/^Description/), {
    target: { value: 'The new site' },
  })
  fireEvent.click(save)

  expect(await screen.findByText('Saved')).toBeTruthy()
  expect(onChanged).toHaveBeenCalledWith(changed)
  expect(calls).toEqual([
    { route: 'PATCH /api/projects/p1', body: { description: 'The new site' } },
  ])
})

test('keeps the description when saving fails', async () => {
  stubApi({ [LIST]: () => Response.json([task]) })
  const { onChanged } = renderPage()

  fireEvent.change(screen.getByLabelText(/^Description/), {
    target: { value: 'The new site' },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Save' }))

  expect(await screen.findByText('Could not save the description')).toBeTruthy()
  expect(
    (screen.getByLabelText(/^Description/) as HTMLTextAreaElement).value,
  ).toBe('The new site')
  expect(onChanged).not.toHaveBeenCalled()
})

test('lists the task types with their number of tasks', async () => {
  stubApi({ [LIST]: () => Response.json([bug, task]) })
  renderPage()

  expect(await screen.findByText('Bug')).toBeTruthy()
  expect(screen.getByText('No tasks')).toBeTruthy()
  expect(screen.getByText('2 tasks')).toBeTruthy()
})

test('adds a task type with the chosen icon and color', async () => {
  const calls = stubApi({
    [LIST]: () => Response.json([task]),
    'POST /api/task-types': () => Response.json(bug, { status: 201 }),
  })
  renderPage()
  fireEvent.click(await screen.findByRole('button', { name: 'Add type' }))

  const form = screen.getByRole('form', { name: 'Add a task type' })
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'Bug' } })
  fireEvent.click(screen.getByRole('radio', { name: 'Bug' }))
  fireEvent.click(screen.getByRole('radio', { name: 'Red' }))
  fireEvent.submit(form)

  expect(await screen.findByText('No tasks')).toBeTruthy()
  expect(calls).toEqual([
    {
      route: 'POST /api/task-types',
      body: {
        projectId: 'p1',
        name: 'Bug',
        description: '',
        color: 'red',
        icon: 'bug',
      },
    },
  ])
  expect(screen.queryByRole('form', { name: 'Add a task type' })).toBeNull()
})

test('asks for a name instead of sending an empty one', async () => {
  const calls = stubApi({ [LIST]: () => Response.json([task]) })
  renderPage()
  fireEvent.click(await screen.findByRole('button', { name: 'Add type' }))

  fireEvent.submit(screen.getByRole('form', { name: 'Add a task type' }))

  expect(screen.getByText('Enter a name.')).toBeTruthy()
  expect(calls).toEqual([])
})

test('says so when the project has a type with the name', async () => {
  stubApi({
    [LIST]: () => Response.json([task]),
    'POST /api/task-types': () =>
      Response.json({ code: 'name_taken' }, { status: 409 }),
  })
  renderPage()
  fireEvent.click(await screen.findByRole('button', { name: 'Add type' }))

  fireEvent.change(screen.getByLabelText('Name'), { target: { value: 'task' } })
  fireEvent.submit(screen.getByRole('form', { name: 'Add a task type' }))

  expect(
    await screen.findByText(
      'This project has a type with this name. Choose a different one.',
    ),
  ).toBeTruthy()
})

test('edits a task type in its row', async () => {
  const story = { ...task, name: 'Story', color: 'green' }
  const calls = stubApi({
    [LIST]: () => Response.json([task]),
    'PATCH /api/task-types/t1': () => Response.json(story),
  })
  renderPage()
  fireEvent.click(await screen.findByRole('button', { name: 'Edit Task' }))

  const name = screen.getByLabelText('Name') as HTMLInputElement
  expect(name.value).toBe('Task')
  fireEvent.change(name, { target: { value: 'Story' } })
  fireEvent.click(screen.getByRole('radio', { name: 'Green' }))
  fireEvent.submit(screen.getByRole('form', { name: 'Edit Task' }))

  expect(await screen.findByText('Story')).toBeTruthy()
  expect(calls).toEqual([
    {
      route: 'PATCH /api/task-types/t1',
      body: {
        name: 'Story',
        description: 'Something to do.',
        color: 'green',
        icon: 'square-check',
      },
    },
  ])
})

test('deletes a type without tasks and keeps one that tasks have', async () => {
  const calls = stubApi({
    [LIST]: () => Response.json([bug, task]),
    'DELETE /api/task-types/t2': () => new Response(null, { status: 204 }),
  })
  renderPage()
  const remove = await screen.findByRole('button', { name: 'Delete Bug' })
  const blocked = screen.getByRole('button', { name: 'Delete Task' })
  expect((blocked as HTMLButtonElement).disabled).toBe(true)

  fireEvent.click(remove)

  await vi.waitFor(() => expect(screen.queryByText('Bug')).toBeNull())
  expect(calls.map((call) => call.route)).toEqual(['DELETE /api/task-types/t2'])
})

test('says how to go on when the project has no types', async () => {
  stubApi({ [LIST]: () => Response.json([]) })
  renderPage()

  expect(await screen.findByText('No task types')).toBeTruthy()
})

test('offers a retry when the task types cannot be loaded', async () => {
  const routes: Routes = {}
  stubApi(routes)
  renderPage()
  await screen.findByText('Could not load the task types')

  routes[LIST] = () => Response.json([task])
  const types = screen.getByRole('region', { name: 'Task types' })
  fireEvent.click(within(types).getByRole('button', { name: 'Try again' }))

  expect(await screen.findByText('Task')).toBeTruthy()
})

test('says so when there is no such project', () => {
  stubApi({})
  render(<ProjectSettingsPage project={undefined} onChanged={vi.fn()} />)

  expect(screen.getByText('Project not found')).toBeTruthy()
})
