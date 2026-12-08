import {
  cleanup,
  fireEvent,
  render,
  screen,
  within,
} from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import type { Project } from '../projects/api.ts'
import type { TaskState } from '../taskStates/api.ts'
import type { TaskType, Workflow } from '../taskTypes/api.ts'
import WorkflowPage from './WorkflowPage.tsx'

// The diagram needs a browser that lays out; it shows what it was given.
vi.mock('./WorkflowDiagram.tsx', () => ({
  default: ({ workflow }: { workflow: Workflow }) => (
    <output aria-label="Diagram">
      {workflow.transitions
        .map((each) => `${each.fromStateId}>${each.toStateId}`)
        .join(' ')}
    </output>
  ),
}))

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
  description: '',
  type: 'open',
  taskCount: 0,
}
const backlog: TaskState = { ...open, id: 's4', name: 'Backlog' }
const doing: TaskState = {
  ...open,
  id: 's2',
  name: 'Doing',
  description: 'Somebody works on it.',
  type: 'in_progress',
}
const done: TaskState = { ...open, id: 's3', name: 'Shipped', type: 'done' }
const states = [backlog, open, doing, done]

const bug: TaskType = {
  id: 't1',
  projectId: 'p1',
  name: 'Bug',
  description: 'Something does not work.',
  color: 'red',
  icon: 'bug',
  taskCount: 0,
  workflow: {
    startStateId: 's1',
    stateIds: ['s1', 's2', 's3'],
    transitions: [
      { fromStateId: 's1', toStateId: 's2', description: 'Somebody starts' },
      { fromStateId: 's2', toStateId: 's3', description: '' },
    ],
  },
}

const SAVE = 'PUT /api/task-types/t1/workflow'

type Routes = Record<string, (body: Workflow) => Response>

// Answers the two lists and each "METHOD /path" given, and 500 for the
// others. Returns what was sent to save.
function stubApi(routes: Routes = {}, types = [bug]) {
  const saved: Workflow[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/task-types?projectId=p1') {
        return Response.json(types)
      }
      if (url === '/api/task-states?projectId=p1') {
        return Response.json(states)
      }
      const body = JSON.parse(String(init?.body))
      saved.push(body)
      return (
        routes[`${init?.method} ${url}`]?.(body) ??
        new Response(null, { status: 500 })
      )
    }),
  )
  return saved
}

async function renderPage(typeId = 't1') {
  render(<WorkflowPage project={website} typeId={typeId} />)
  return within(await screen.findByRole('form', { name: 'Workflow of Bug' }))
}

function checkbox(name: string) {
  return screen.getByRole<HTMLInputElement>('checkbox', { name })
}

function saveButton() {
  return screen.getByRole<HTMLButtonElement>('button', {
    name: 'Save workflow',
  })
}

test('shows the states, the start state and the transitions of a type', async () => {
  stubApi()
  await renderPage()

  expect(screen.getByText('Something does not work.')).toBeTruthy()
  expect(checkbox('To do').checked).toBe(true)
  expect(checkbox('Backlog').checked).toBe(false)
  expect(
    screen.getByLabelText<HTMLSelectElement>('New tasks start in').value,
  ).toBe('s1')
  expect(checkbox('From To do to Doing').checked).toBe(true)
  expect(checkbox('From To do to Shipped').checked).toBe(false)
  expect(
    screen.getByLabelText<HTMLInputElement>(
      'Description of the move from To do to Doing',
    ).value,
  ).toBe('Somebody starts')
  // A state outside the workflow has no moves.
  expect(screen.queryByRole('checkbox', { name: /Backlog to/ })).toBeNull()
  expect(saveButton().disabled).toBe(true)
})

test('draws what is being edited before it is saved', async () => {
  stubApi()
  await renderPage()

  fireEvent.click(checkbox('From Shipped to To do'))

  expect(screen.getByLabelText('Diagram').textContent).toBe('s1>s2 s2>s3 s3>s1')
})

test('saves the changed workflow', async () => {
  const saved = stubApi({
    [SAVE]: (workflow) => Response.json({ ...bug, workflow }),
  })
  await renderPage()

  fireEvent.click(checkbox('From To do to Doing'))
  fireEvent.click(checkbox('From To do to Shipped'))
  fireEvent.change(
    screen.getByLabelText('Description of the move from To do to Shipped'),
    { target: { value: ' Not worth doing ' } },
  )
  fireEvent.click(saveButton())

  expect(await screen.findByText('Saved')).toBeTruthy()
  expect(saved).toEqual([
    {
      startStateId: 's1',
      stateIds: ['s1', 's2', 's3'],
      transitions: [
        { fromStateId: 's2', toStateId: 's3', description: '' },
        { fromStateId: 's1', toStateId: 's3', description: 'Not worth doing' },
      ],
    },
  ])
  expect(saveButton().disabled).toBe(true)
})

test('takes the transitions of a state out with it', async () => {
  const saved = stubApi({
    [SAVE]: (workflow) => Response.json({ ...bug, workflow }),
  })
  await renderPage()

  fireEvent.click(checkbox('Doing'))
  fireEvent.click(saveButton())

  await screen.findByText('Saved')
  expect(saved).toEqual([
    { startStateId: 's1', stateIds: ['s1', 's3'], transitions: [] },
  ])
})

test('starts in another open state when the start state goes', async () => {
  stubApi()
  await renderPage()
  const start = screen.getByLabelText<HTMLSelectElement>('New tasks start in')

  fireEvent.click(checkbox('Backlog'))
  fireEvent.click(checkbox('To do'))

  expect(start.value).toBe('s4')
})

test.each([
  ['an open state to start in', 'To do', /Choose an open state/],
  ['a done state', 'Shipped', /Add a done state/],
])('does not save a workflow without %s', async (_name, state, problem) => {
  stubApi()
  await renderPage()

  fireEvent.click(checkbox(state))

  expect(screen.getByText(problem)).toBeTruthy()
  expect(saveButton().disabled).toBe(true)
})

test('discards the changes', async () => {
  stubApi()
  await renderPage()

  fireEvent.click(checkbox('Doing'))
  fireEvent.click(screen.getByRole('button', { name: 'Discard changes' }))

  expect(checkbox('Doing').checked).toBe(true)
  expect(checkbox('From To do to Doing').checked).toBe(true)
})

test('says so when tasks are in a state that was taken out', async () => {
  stubApi({
    [SAVE]: () => Response.json({ code: 'state_in_use' }, { status: 409 }),
  })
  await renderPage()

  fireEvent.click(checkbox('Doing'))
  fireEvent.click(saveButton())

  expect(
    await screen.findByText(/Tasks of this type are in a state/),
  ).toBeTruthy()
  expect(checkbox('Doing').checked).toBe(false)
})

test('keeps the changes when saving fails', async () => {
  stubApi()
  await renderPage()

  fireEvent.click(checkbox('From To do to Shipped'))
  fireEvent.click(saveButton())

  expect(await screen.findByText('Could not save the workflow')).toBeTruthy()
  expect(checkbox('From To do to Shipped').checked).toBe(true)
  expect(saveButton().disabled).toBe(false)
})

test('says so when the project has no such task type', async () => {
  stubApi()
  render(<WorkflowPage project={website} typeId="t9" />)

  expect(await screen.findByText('No such task type')).toBeTruthy()
})

test('says so when there is no such project', () => {
  stubApi()
  render(<WorkflowPage project={undefined} typeId="t1" />)

  expect(screen.queryByRole('form')).toBeNull()
  expect(fetch).not.toHaveBeenCalled()
})
