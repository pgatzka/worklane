import {
  cleanup,
  fireEvent,
  render,
  screen,
  waitFor,
} from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import App from './App.tsx'
import type { User } from './auth/api.ts'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  window.location.hash = ''
})

const ada: User = {
  id: '1',
  username: 'ada',
  role: 'user',
  mustChangePassword: false,
  active: true,
  createdAt: '2026-12-08T10:00:00.000Z',
  avatarIcon: 'user',
  avatarColor: 'blue',
}
const admin: User = { ...ada, id: '2', username: 'admin', role: 'admin' }

const signedOut = () =>
  Response.json({ message: 'Sign in to continue.' }, { status: 401 })

type Reply = (body: unknown) => Response

// Answers each request by "METHOD path"; anything else is an empty list.
function stubApi(routes: Record<string, Reply>) {
  const calls: { route: string; body: unknown }[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const route = `${init?.method ?? 'GET'} ${url}`
      const body = init?.body ? JSON.parse(String(init.body)) : undefined
      calls.push({ route, body })
      return (routes[route] ?? (() => Response.json([])))(body)
    }),
  )
  return calls
}

function type(label: string, value: string) {
  fireEvent.change(screen.getByLabelText(label), { target: { value } })
}

test('renders the tasks page for a signed-in account', async () => {
  stubApi({ 'GET /api/auth/me': () => Response.json(ada) })

  render(<App />)

  const heading = await screen.findByRole('heading', { name: 'Tasks' })
  expect(heading.tagName).toBe('H1')
  expect(screen.getByText('ada')).toBeTruthy()
})

test('renders the theme preview at #theme-preview', () => {
  window.location.hash = '#theme-preview'

  render(<App />)

  expect(screen.getByRole('heading', { name: 'Theme preview' })).toBeTruthy()
})

test('asks to sign in when nobody is signed in, then shows the tasks', async () => {
  const calls = stubApi({
    'GET /api/auth/me': signedOut,
    'POST /api/auth/login': () => Response.json(ada),
  })
  render(<App />)
  await screen.findByRole('heading', { name: 'Sign in' })

  type('Username', 'ada')
  type('Password', 'correct horse')
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))

  expect(await screen.findByRole('heading', { name: 'Tasks' })).toBeTruthy()
  expect(calls).toContainEqual({
    route: 'POST /api/auth/login',
    body: { username: 'ada', password: 'correct horse' },
  })
})

test('says so when the username or password is wrong', async () => {
  stubApi({ 'GET /api/auth/me': signedOut, 'POST /api/auth/login': signedOut })
  render(<App />)
  await screen.findByRole('heading', { name: 'Sign in' })

  type('Username', 'ada')
  type('Password', 'wrong')
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))

  expect(await screen.findByText('Wrong username or password')).toBeTruthy()
  expect(screen.queryByRole('heading', { name: 'Tasks' })).toBeNull()
})

test('tells a deactivated account why it cannot sign in', async () => {
  stubApi({
    'GET /api/auth/me': signedOut,
    'POST /api/auth/login': () =>
      Response.json({ code: 'account_deactivated' }, { status: 403 }),
  })
  render(<App />)
  await screen.findByRole('heading', { name: 'Sign in' })

  type('Username', 'ada')
  type('Password', 'correct horse')
  fireEvent.click(screen.getByRole('button', { name: 'Sign in' }))

  expect(await screen.findByText('This account is deactivated')).toBeTruthy()
})

test('makes an account with an initial password choose its own first', async () => {
  const calls = stubApi({
    'GET /api/auth/me': () =>
      Response.json({ ...ada, mustChangePassword: true }),
    'POST /api/auth/password': () => Response.json(ada),
  })
  render(<App />)
  await screen.findByRole('heading', { name: 'Choose your password' })
  expect(screen.queryByRole('heading', { name: 'Tasks' })).toBeNull()

  type('Current password', 'initial-password')
  type('New password', 'my own password')
  type('Repeat new password', 'my own password')
  fireEvent.click(screen.getByRole('button', { name: 'Change password' }))

  expect(await screen.findByRole('heading', { name: 'Tasks' })).toBeTruthy()
  expect(calls).toContainEqual({
    route: 'POST /api/auth/password',
    body: {
      currentPassword: 'initial-password',
      newPassword: 'my own password',
    },
  })
})

test('does not send a new password that was repeated differently', async () => {
  const calls = stubApi({
    'GET /api/auth/me': () =>
      Response.json({ ...ada, mustChangePassword: true }),
  })
  render(<App />)
  await screen.findByRole('heading', { name: 'Choose your password' })

  type('Current password', 'initial-password')
  type('New password', 'my own password')
  type('Repeat new password', 'my own passwort')
  fireEvent.click(screen.getByRole('button', { name: 'Change password' }))

  expect(screen.getByText('The two new passwords do not match.')).toBeTruthy()
  expect(calls.map((call) => call.route)).toEqual(['GET /api/auth/me'])
})

test('offers the user management only to admins', async () => {
  stubApi({ 'GET /api/auth/me': () => Response.json(ada) })
  window.location.hash = '#users'

  render(<App />)

  expect(await screen.findByRole('heading', { name: 'Tasks' })).toBeTruthy()
  expect(screen.queryByRole('link', { name: 'Users' })).toBeNull()
})

test('opens the user management for an admin', async () => {
  stubApi({
    'GET /api/auth/me': () => Response.json(admin),
    'GET /api/users': () => Response.json([admin]),
  })
  window.location.hash = '#users'

  render(<App />)

  expect(await screen.findByRole('heading', { name: 'Users' })).toBeTruthy()
  expect(
    screen.getByRole('link', { name: 'Users' }).getAttribute('aria-current'),
  ).toBe('page')
})

test('shows the account with its icon in the sidebar', async () => {
  stubApi({
    'GET /api/auth/me': () =>
      Response.json({ ...ada, avatarIcon: 'rocket', avatarColor: 'green' }),
  })

  render(<App />)

  const profile = await screen.findByRole('link', { name: 'ada' })
  expect(profile.getAttribute('href')).toBe('#profile')
  const avatar = profile.querySelector('.avatar')
  expect(avatar?.getAttribute('data-icon')).toBe('rocket')
  expect(avatar?.getAttribute('data-color')).toBe('green')
})

test('opens the profile, where the icon and the password are changed', async () => {
  stubApi({ 'GET /api/auth/me': () => Response.json(ada) })
  window.location.hash = '#profile'

  render(<App />)

  expect(await screen.findByRole('heading', { name: 'Profile' })).toBeTruthy()
  expect(
    screen.getByRole('link', { name: 'ada' }).getAttribute('aria-current'),
  ).toBe('page')
  expect(screen.getByRole('group', { name: 'Icon' })).toBeTruthy()
  expect(screen.getByLabelText('Current password')).toBeTruthy()
})

test('shows a newly chosen icon in the sidebar at once', async () => {
  const calls = stubApi({
    'GET /api/auth/me': () => Response.json(ada),
    'POST /api/auth/avatar': (body) =>
      Response.json({ ...ada, ...(body as object) }),
  })
  window.location.hash = '#profile'
  render(<App />)

  fireEvent.click(await screen.findByRole('radio', { name: 'Rocket' }))
  fireEvent.click(screen.getByRole('radio', { name: 'Green' }))

  await waitFor(() => {
    const avatar = screen
      .getByRole('link', { name: 'ada' })
      .querySelector('.avatar')
    expect(avatar?.getAttribute('data-icon')).toBe('rocket')
    expect(avatar?.getAttribute('data-color')).toBe('green')
  })
  expect(calls).toContainEqual({
    route: 'POST /api/auth/avatar',
    body: { avatarIcon: 'rocket', avatarColor: 'green' },
  })
})

test('keeps the previous icon when the new one cannot be saved', async () => {
  stubApi({
    'GET /api/auth/me': () => Response.json(ada),
    'POST /api/auth/avatar': () => Response.json({}, { status: 500 }),
  })
  window.location.hash = '#profile'
  render(<App />)

  fireEvent.click(await screen.findByRole('radio', { name: 'Rocket' }))

  expect(await screen.findByText('Could not save your icon')).toBeTruthy()
  expect(
    screen.getByRole<HTMLInputElement>('radio', { name: 'Person' }).checked,
  ).toBe(true)
})

test('returns to the sign-in page after signing out', async () => {
  stubApi({
    'GET /api/auth/me': () => Response.json(ada),
    'POST /api/auth/logout': () => new Response(null, { status: 204 }),
  })
  render(<App />)

  fireEvent.click(await screen.findByRole('button', { name: 'Sign out' }))

  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy()
})

test('returns to the sign-in page when the session has ended', async () => {
  stubApi({
    'GET /api/auth/me': () => Response.json(ada),
    'GET /api/tasks': signedOut,
  })

  render(<App />)

  expect(await screen.findByRole('heading', { name: 'Sign in' })).toBeTruthy()
})

const website = {
  id: 'p1',
  key: 'WEB',
  name: 'Website',
  description: 'The relaunch',
  favorite: false,
  createdAt: '2026-12-08T10:00:00.000Z',
}
const app = { ...website, id: 'p2', key: 'APP', name: 'App', favorite: true }

function favorites() {
  return screen.getByRole('region', { name: 'Favorite projects' })
}

test('lists only the favorite projects in the sidebar', async () => {
  stubApi({
    'GET /api/auth/me': () => Response.json(ada),
    'GET /api/projects': () => Response.json([app, website]),
  })

  render(<App />)

  await screen.findByRole('heading', { name: 'Tasks' })
  const links = favorites().querySelectorAll('a')
  expect([...links].map((link) => link.textContent)).toEqual(['App'])
  expect(links[0].getAttribute('href')).toBe('#projects/p2')
})

test('says how to get favorites when there are none', async () => {
  stubApi({ 'GET /api/auth/me': () => Response.json(ada) })

  render(<App />)

  await screen.findByRole('heading', { name: 'Tasks' })
  expect(favorites().textContent).toContain('Star a project to keep it here.')
})

test('adds a project to the sidebar when it is starred', async () => {
  const calls = stubApi({
    'GET /api/auth/me': () => Response.json(ada),
    'GET /api/projects': () => Response.json([website]),
    'POST /api/projects/p1/favorite': () =>
      Response.json({ ...website, favorite: true }),
  })
  window.location.hash = '#projects'
  render(<App />)

  fireEvent.click(
    await screen.findByRole('button', {
      name: 'Add Website to your favorites',
    }),
  )

  await waitFor(() =>
    expect(calls.map((call) => call.route)).toContain(
      'POST /api/projects/p1/favorite',
    ),
  )
  expect(favorites().querySelector('a')?.textContent).toBe('Website')
})

test('takes the star back when it cannot be saved', async () => {
  stubApi({
    'GET /api/auth/me': () => Response.json(ada),
    'GET /api/projects': () => Response.json([website]),
    'POST /api/projects/p1/favorite': () => Response.json({}, { status: 500 }),
  })
  window.location.hash = '#projects'
  render(<App />)

  fireEvent.click(
    await screen.findByRole('button', {
      name: 'Add Website to your favorites',
    }),
  )

  expect(await screen.findByText('Could not change the favorite')).toBeTruthy()
  expect(favorites().querySelector('a')).toBeNull()
})

test('opens a project with its tasks', async () => {
  const calls = stubApi({
    'GET /api/auth/me': () => Response.json(ada),
    'GET /api/projects': () => Response.json([app, website]),
    'GET /api/tasks?projectId=p2': () =>
      Response.json([
        {
          id: 't1',
          projectId: 'p2',
          typeId: 'y1',
          stateId: 's1',
          title: 'Ship the beta',
          description: '',
          createdAt: '2026-12-08T10:00:00.000Z',
        },
      ]),
  })
  window.location.hash = '#projects/p2'

  render(<App />)

  const heading = await screen.findByRole('heading', { name: 'App' })
  expect(heading.tagName).toBe('H1')
  expect(
    await screen.findByRole('heading', { name: 'Ship the beta' }),
  ).toBeTruthy()
  expect(calls.map((call) => call.route)).not.toContain('GET /api/tasks')
  expect(favorites().querySelector('a')?.getAttribute('aria-current')).toBe(
    'page',
  )
})

test('says so when the project in the address does not exist', async () => {
  stubApi({ 'GET /api/auth/me': () => Response.json(ada) })
  window.location.hash = '#projects/nope'

  render(<App />)

  expect(
    await screen.findByRole('heading', { name: 'Project not found' }),
  ).toBeTruthy()
})

test('offers a retry when the projects cannot be loaded', async () => {
  let online = false
  stubApi({
    'GET /api/auth/me': () => Response.json(ada),
    'GET /api/projects': () =>
      online ? Response.json([website]) : Response.json({}, { status: 500 }),
  })
  window.location.hash = '#projects'
  render(<App />)
  await screen.findByText('Could not load the projects')

  online = true
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))

  expect(await screen.findByRole('link', { name: 'Website' })).toBeTruthy()
})
