import { screen, waitFor } from '@testing-library/react'
import { expect, test } from 'vitest'
import {
  anna,
  app,
  ben,
  bug,
  details,
  done,
  heading,
  inProgress,
  mockBackend,
  noAnswer,
  openApp,
  refusal,
  task,
  webTask,
  website,
} from '../testing.tsx'
import type { Call } from '../testing.tsx'

const other = { ...webTask, key: 'key-2', code: 'WEB-2', title: 'Test it' }

async function open(answers: Record<string, unknown> = {}, address = '/') {
  const calls = mockBackend({
    'GET /api/me': anna,
    'GET /api/projects': [website],
    'GET /api/task-types': [task],
    'GET /api/tasks': { tasks: [webTask] },
    ...answers,
  })
  const { user } = openApp(address)
  await heading(address === '/' ? 'Tasks' : 'Website')
  return { calls, user }
}

function select(name: string) {
  return screen.getByRole<HTMLSelectElement>('combobox', { name })
}

function title() {
  return screen.getByRole<HTMLInputElement>('textbox', { name: 'Title' })
}

function posted(calls: Call[]) {
  return calls.filter(({ route }) => route.startsWith('POST'))
}

test('shows each task with its type, project, state and assignee', async () => {
  await open({
    'GET /api/tasks': {
      tasks: [{ ...webTask, assignee: { ...ben, active: false } }],
    },
  })
  const link = await screen.findByRole('link', { name: 'Write it' })

  expect(link.getAttribute('href')).toBe('/projects/key-web/tasks/key-1')
  expect(screen.getByText('WEB-1')).toBeTruthy()
  expect(screen.getByRole('img', { name: 'Task' })).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Website' })).toBeTruthy()
  expect(screen.getByText(/ben \(inactive\)/)).toBeTruthy()
  expect(
    Array.from(select('State of WEB-1').options, ({ text }) => text),
  ).toEqual(['Open', 'Done'])
})

test('says how to start without tasks and without projects', async () => {
  await open({ 'GET /api/tasks': { tasks: [] } })
  expect(await screen.findByText('No tasks yet')).toBeTruthy()
})

test('sends to the projects when there is none', async () => {
  await open({ 'GET /api/projects': [] })
  expect(await screen.findByText('Create a project first')).toBeTruthy()
})

test('offers a retry when the server does not answer', async () => {
  await open({ 'GET /api/tasks': noAnswer })
  expect((await screen.findByRole('alert')).textContent).toContain(
    'Could not load the tasks',
  )
})

test('loads more tasks on demand', async () => {
  const { calls, user } = await open({
    'GET /api/tasks': ({ url }: Call) =>
      url.includes('cursor=')
        ? { tasks: [other] }
        : { tasks: [webTask], next: 'a b' },
  })
  await user.click(await screen.findByRole('button', { name: 'Load more' }))

  expect(await screen.findByRole('link', { name: 'Test it' })).toBeTruthy()
  expect(screen.getByRole('link', { name: 'Write it' })).toBeTruthy()
  expect(screen.queryByRole('button', { name: 'Load more' })).toBeNull()
  expect(calls.at(-1)?.url).toBe('/api/tasks?cursor=a+b')
})

test('creates a task, shows it and clears the form', async () => {
  const tasks = [webTask]
  const { calls, user } = await open({
    'GET /api/tasks': () => ({ tasks }),
    'POST /api/tasks': () => {
      tasks.unshift(other)
      return { ...details, task: other }
    },
  })
  await waitFor(() => expect(select('Type').value).toBe('key-task'))
  await user.type(title(), ' Test it ')
  await user.dblClick(screen.getByRole('button', { name: 'Create task' }))

  expect(await screen.findByText('Task WEB-2 created')).toBeTruthy()
  expect(await screen.findByRole('link', { name: 'Test it' })).toBeTruthy()
  expect(posted(calls).map(({ body }) => body)).toEqual([
    { project: 'key-web', type: 'key-task', title: 'Test it', description: '' },
  ])
  expect(title().value).toBe('')
  expect(document.activeElement).toBe(title())
})

test('asks for what is missing, one after the other', async () => {
  const { calls, user } = await open({
    'GET /api/projects': [app, website],
    'GET /api/task-types': [bug, task],
  })
  const create = await screen.findByRole('button', { name: 'Create task' })
  await user.click(create)
  expect(screen.getByText('Choose a project.')).toBeTruthy()
  expect(document.activeElement).toBe(select('Project'))

  await user.selectOptions(select('Project'), 'key-web')
  await waitFor(() => expect(select('Type').disabled).toBe(false))
  await user.click(create)
  expect(screen.getByText('Choose a type.')).toBeTruthy()
  expect(document.activeElement).toBe(select('Type'))

  await user.selectOptions(select('Type'), 'key-bug')
  await user.click(create)
  expect(screen.getByText('Enter a title.')).toBeTruthy()
  expect(document.activeElement).toBe(title())
  expect(posted(calls)).toEqual([])
})

test('keeps the input when the server does not answer', async () => {
  const { user } = await open({ 'POST /api/tasks': noAnswer })
  await waitFor(() => expect(select('Type').value).toBe('key-task'))
  await user.type(title(), 'Test it{Enter}')

  expect((await screen.findByRole('alert')).textContent).toContain(
    'Check your connection',
  )
  expect(title().value).toBe('Test it')
})

test('offers a retry when the types cannot be loaded', async () => {
  await open({ 'GET /api/task-types': noAnswer })
  expect((await screen.findByRole('alert')).textContent).toContain(
    'Could not load the task types',
  )
})

test('shows only the tasks of a project on its page', async () => {
  const { calls } = await open({}, '/projects/key-web')
  await screen.findByRole('link', { name: 'Write it' })

  expect(calls.some(({ url }) => url === '/api/tasks?project=key-web')).toBe(
    true,
  )
  expect(screen.queryByRole('combobox', { name: 'Project' })).toBeNull()
})

test('moves a task and blocks the next move until it is saved', async () => {
  let current = webTask
  let save = () => {}
  const { calls, user } = await open({
    'GET /api/tasks': () => ({ tasks: [current] }),
    'PATCH /api/tasks/key-1': () =>
      new Promise((resolve) => {
        save = () => {
          current = { ...webTask, state: done, moves: [] }
          resolve({ ...details, task: current })
        }
      }),
  })
  await screen.findByRole('link', { name: 'Write it' })
  await user.selectOptions(select('State of WEB-1'), 'Done')
  await waitFor(() => expect(select('State of WEB-1').value).toBe('key-done'))
  await user.selectOptions(select('State of WEB-1'), 'Open')
  save()

  await waitFor(() => expect(select('State of WEB-1').options).toHaveLength(1))
  expect(select('State of WEB-1').value).toBe('key-done')
  expect(
    calls.filter(({ route }) => route.startsWith('PATCH')).map((c) => c.body),
  ).toEqual([{ state: 'key-done' }])
})

test('lists the states in their order, wherever the task is', async () => {
  await open({
    'GET /api/tasks': {
      tasks: [{ ...webTask, state: done, moves: [inProgress, webTask.state] }],
    },
  })
  await screen.findByRole('link', { name: 'Write it' })

  expect(
    Array.from(select('State of WEB-1').options, ({ text }) => text),
  ).toEqual(['Open', 'In progress', 'Done'])
  expect(select('State of WEB-1').value).toBe('key-done')
})

test('shows the old state again when a task cannot be moved', async () => {
  const { user } = await open({
    'PATCH /api/tasks/key-1': refusal(409, 'not_allowed'),
  })
  await screen.findByRole('link', { name: 'Write it' })
  await user.selectOptions(select('State of WEB-1'), 'Done')

  expect((await screen.findByRole('alert')).textContent).toContain(
    'Could not move WEB-1',
  )
  expect(select('State of WEB-1').value).toBe('key-open')
})
