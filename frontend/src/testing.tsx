import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { createMemoryRouter } from 'react-router'
import type { RouteObject } from 'react-router'
import { vi } from 'vitest'
import type {
  Account,
  ErrorCode,
  Me,
  Project,
  Task,
  TaskDetails,
  TaskState,
  TaskType,
} from './api/types.ts'
import App from './App.tsx'
import { createQueryClient } from './queryClient.ts'
import { routes as appRoutes } from './routes.tsx'

export const anna: Me = {
  key: 'key-anna',
  username: 'anna',
  avatarIcon: 'cat',
  avatarColor: 'teal',
  admin: false,
  accountConsole: 'http://keycloak.test/account',
}

export const website: Project = {
  key: 'key-web',
  code: 'WEB',
  name: 'Website',
  description: 'The shop',
  favorite: false,
}

export const app: Project = {
  key: 'key-app',
  code: 'APP',
  name: 'App',
  description: '',
  favorite: false,
}

export const open: TaskState = {
  key: 'key-open',
  name: 'Open',
  description: '',
  type: 'open',
  taskCount: 0,
}

export const inProgress: TaskState = {
  key: 'key-progress',
  name: 'In progress',
  description: 'Somebody is on it',
  type: 'in_progress',
  taskCount: 0,
}

export const done: TaskState = {
  key: 'key-done',
  name: 'Done',
  description: '',
  type: 'done',
  taskCount: 0,
}

export const task: TaskType = {
  key: 'key-task',
  name: 'Task',
  description: '',
  color: 'blue',
  icon: 'square_check',
  taskCount: 0,
  workflow: {
    start: 'key-open',
    states: ['key-open', 'key-done'],
    transitions: [{ from: 'key-open', to: 'key-done', description: 'Tested' }],
  },
}

export const bug: TaskType = {
  ...task,
  key: 'key-bug',
  name: 'Bug',
  description: 'Something is broken',
  color: 'red',
  icon: 'bug',
  taskCount: 2,
}

export const ben: Account = {
  key: 'key-ben',
  username: 'ben',
  avatarIcon: 'dog',
  avatarColor: 'green',
  active: true,
}

export const webTask: Task = {
  key: 'key-1',
  code: 'WEB-1',
  title: 'Write it',
  excerpt: 'All of it',
  project: website,
  type: task,
  state: open,
  moves: [done],
}

export const details: TaskDetails = {
  task: webTask,
  description: 'All of it',
  createdAt: '2026-12-01T10:00:00Z',
  createdBy: 'anna',
  updatedAt: '2026-12-02T10:00:00Z',
}

export type Call = { route: string; url: string; body: unknown }

/** What the backend answers; a function can read the call or fail. */
type Answer = unknown | ((call: Call) => unknown)

export function refusal(status: number, code: ErrorCode) {
  return new Response(JSON.stringify({ status, code, detail: code }), {
    status,
  })
}

/** Use as an answer: the request never reaches the server. */
export function noAnswer() {
  throw new TypeError('Failed to fetch')
}

/**
 * Stands in for the backend. The answers are named by method and path, such
 * as "GET /api/me"; they can be replaced during a test. Returns the calls.
 */
export function mockBackend(answers: Record<string, Answer>) {
  const calls: Call[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, options: RequestInit = {}) => {
      const route = `${options.method ?? 'GET'} ${url.split('?')[0]}`
      const body: unknown =
        typeof options.body === 'string' ? JSON.parse(options.body) : undefined
      const call = { route, url, body }
      calls.push(call)
      if (!(route in answers)) {
        return refusal(404, 'not_found')
      }
      const answer = answers[route]
      const result: unknown = await (typeof answer === 'function'
        ? (answer as (call: Call) => unknown)(call)
        : answer)
      return result instanceof Response
        ? result.clone()
        : new Response(result === undefined ? '' : JSON.stringify(result))
    }),
  )
  return calls
}

/** Opens the app at an address, as the signed-in account. */
export function openApp(address: string, routes: RouteObject[] = appRoutes) {
  const router = createMemoryRouter(routes, { initialEntries: [address] })
  render(<App queryClient={createQueryClient()} router={router} />)
  return { router, user: userEvent.setup() }
}

export function heading(name: string) {
  return screen.findByRole('heading', { level: 1, name })
}
