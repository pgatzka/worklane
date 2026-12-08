import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import type { User } from '../auth/api.ts'
import UsersPage from './UsersPage.tsx'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const admin: User = {
  id: '1',
  username: 'admin',
  role: 'admin',
  mustChangePassword: false,
  active: true,
  createdAt: '2026-12-08T10:00:00.000Z',
  avatarIcon: 'user',
  avatarColor: 'blue',
}
const ada: User = {
  ...admin,
  id: '2',
  username: 'ada',
  role: 'user',
  mustChangePassword: true,
}

type Reply = () => Response

type Stub = {
  list: Reply
  create?: Reply
  /** Answers by the path after /api/users/, such as "2/deactivate". */
  actions?: Record<string, Reply>
}

// Answers GET and POST /api/users and records what was posted. The posts
// to an account are recorded by their path.
function stubApi({ list, create, actions = {} }: Stub) {
  const posted: unknown[] = []
  const failed = () => new Response(null, { status: 500 })
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method !== 'POST') {
        return list()
      }
      if (url !== '/api/users') {
        const path = url.replace('/api/users/', '')
        posted.push(path)
        return (actions[path] ?? failed)()
      }
      posted.push(JSON.parse(String(init.body)))
      return (create ?? failed)()
    }),
  )
  return posted
}

function submit(username: string) {
  fireEvent.change(screen.getByLabelText('Username'), {
    target: { value: username },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Create account' }))
}

test('lists the accounts and marks the own one', async () => {
  stubApi({ list: () => Response.json([ada, admin]) })

  render(<UsersPage currentUser={admin} />)

  expect(await screen.findByText('Initial password')).toBeTruthy()
  expect(screen.getByText('(you)')).toBeTruthy()
  expect(screen.getAllByRole('row')).toHaveLength(3)
})

test('creates an account and shows its initial password', async () => {
  const posted = stubApi({
    list: () => Response.json([admin]),
    create: () =>
      Response.json(
        { user: ada, initialPassword: 'k3Jx-initial-pw1' },
        { status: 201 },
      ),
  })
  render(<UsersPage currentUser={admin} />)
  await screen.findByText('(you)')

  submit(' Ada ')

  expect((await screen.findByLabelText('Initial password')).textContent).toBe(
    'k3Jx-initial-pw1',
  )
  expect(posted).toEqual([{ username: 'ada', role: 'user' }])
  expect(screen.getAllByRole('row')).toHaveLength(3)
  expect((screen.getByLabelText('Username') as HTMLInputElement).value).toBe('')
})

test('creates an admin when that role is chosen', async () => {
  const posted = stubApi({ list: () => Response.json([admin]) })
  render(<UsersPage currentUser={admin} />)
  await screen.findByText('(you)')

  fireEvent.click(screen.getByRole('button', { name: 'Admin' }))
  submit('grace')

  await screen.findByText('Could not create the account')
  expect(posted).toEqual([{ username: 'grace', role: 'admin' }])
})

test('hides the initial password after "Done"', async () => {
  stubApi({
    list: () => Response.json([admin]),
    create: () =>
      Response.json(
        { user: ada, initialPassword: 'k3Jx-initial-pw1' },
        { status: 201 },
      ),
  })
  render(<UsersPage currentUser={admin} />)
  await screen.findByText('(you)')
  submit('ada')

  fireEvent.click(await screen.findByRole('button', { name: 'Done' }))

  expect(screen.queryByText('k3Jx-initial-pw1')).toBeNull()
})

test('explains the username rule instead of sending a bad one', async () => {
  const posted = stubApi({ list: () => Response.json([admin]) })
  render(<UsersPage currentUser={admin} />)
  await screen.findByText('(you)')

  submit('ada lovelace')

  expect(screen.getByText(/Use 3 to 50 lowercase letters/)).toBeTruthy()
  expect(posted).toEqual([])
})

test('says when the username is taken and keeps the input', async () => {
  stubApi({
    list: () => Response.json([admin]),
    create: () => Response.json({ code: 'username_taken' }, { status: 409 }),
  })
  render(<UsersPage currentUser={admin} />)
  await screen.findByText('(you)')

  submit('ada')

  expect(
    await screen.findByText('There already is an account named ada.'),
  ).toBeTruthy()
  expect((screen.getByLabelText('Username') as HTMLInputElement).value).toBe(
    'ada',
  )
})

test('offers a retry when the accounts cannot be loaded', async () => {
  let online = false
  stubApi({
    list: () =>
      online ? Response.json([admin]) : new Response(null, { status: 500 }),
  })
  render(<UsersPage currentUser={admin} />)
  await screen.findByText('Could not load the accounts')

  online = true
  fireEvent.click(screen.getByRole('button', { name: 'Try again' }))

  expect(await screen.findByText('(you)')).toBeTruthy()
})

test('offers no actions on the own account', async () => {
  stubApi({ list: () => Response.json([ada, admin]) })

  render(<UsersPage currentUser={admin} />)
  await screen.findByText('(you)')

  expect(
    screen.getByRole('button', { name: 'Reset password of ada' }),
  ).toBeTruthy()
  expect(
    screen.queryByRole('button', { name: 'Reset password of admin' }),
  ).toBeNull()
  expect(screen.queryByRole('button', { name: 'Deactivate admin' })).toBeNull()
})

test('resets a password after a confirmation and shows the new one', async () => {
  const posted = stubApi({
    list: () => Response.json([{ ...ada, mustChangePassword: false }, admin]),
    actions: {
      '2/password-reset': () =>
        Response.json({ user: ada, initialPassword: 'n3w-initial-pw22' }),
    },
  })
  vi.stubGlobal(
    'confirm',
    vi.fn(() => true),
  )
  render(<UsersPage currentUser={admin} />)

  fireEvent.click(
    await screen.findByRole('button', { name: 'Reset password of ada' }),
  )

  expect((await screen.findByLabelText('Initial password')).textContent).toBe(
    'n3w-initial-pw22',
  )
  expect(screen.getByText('Password of ada reset')).toBeTruthy()
  expect(screen.getByText('Initial password')).toBeTruthy()
  expect(posted).toEqual(['2/password-reset'])
})

test('does not reset a password when the confirmation is declined', async () => {
  const posted = stubApi({ list: () => Response.json([ada, admin]) })
  vi.stubGlobal(
    'confirm',
    vi.fn(() => false),
  )
  render(<UsersPage currentUser={admin} />)

  fireEvent.click(
    await screen.findByRole('button', { name: 'Reset password of ada' }),
  )

  expect(posted).toEqual([])
})

test('deactivates an account and offers to activate it again', async () => {
  const posted = stubApi({
    list: () => Response.json([ada, admin]),
    actions: {
      '2/deactivate': () => Response.json({ ...ada, active: false }),
      '2/activate': () => Response.json(ada),
    },
  })
  render(<UsersPage currentUser={admin} />)

  fireEvent.click(await screen.findByRole('button', { name: 'Deactivate ada' }))

  expect(await screen.findByText('Deactivated')).toBeTruthy()
  fireEvent.click(screen.getByRole('button', { name: 'Activate ada' }))
  expect(
    await screen.findByRole('button', { name: 'Deactivate ada' }),
  ).toBeTruthy()
  expect(screen.queryByText('Deactivated')).toBeNull()
  expect(posted).toEqual(['2/deactivate', '2/activate'])
})

test('says when an account could not be deactivated', async () => {
  stubApi({ list: () => Response.json([ada, admin]) })
  render(<UsersPage currentUser={admin} />)

  fireEvent.click(await screen.findByRole('button', { name: 'Deactivate ada' }))

  expect(
    await screen.findByText(/Could not deactivate ada. Nothing was changed./),
  ).toBeTruthy()
  expect(screen.queryByText('Deactivated')).toBeNull()
})
