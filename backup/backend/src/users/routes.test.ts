import { expect, test } from 'vitest'
import { verifyPassword } from '../auth/passwords.ts'
import { buildTestApp, signedIn, signIn } from '../testing.ts'

type TestApp = ReturnType<typeof buildTestApp>

async function createUser(api: TestApp, payload: object) {
  const headers = await signedIn(api, { role: 'admin' })
  return api.app.inject({ method: 'POST', url: '/api/users', payload, headers })
}

test('lets an admin create an account and returns its initial password once', async () => {
  const api = buildTestApp()

  const response = await createUser(api, { username: 'ada', role: 'user' })

  expect(response.statusCode).toBe(201)
  const { user, initialPassword } = response.json()
  expect(user).toMatchObject({
    username: 'ada',
    role: 'user',
    mustChangePassword: true,
  })
  expect(initialPassword.length).toBeGreaterThanOrEqual(16)

  const stored = api.users.stored.find(({ username }) => username === 'ada')!
  expect(stored.passwordHash).not.toContain(initialPassword)
  expect(await verifyPassword(initialPassword, stored.passwordHash)).toBe(true)
})

test('records which admin created the account', async () => {
  const api = buildTestApp()

  await createUser(api, { username: 'ada', role: 'user' })

  const [admin, ada] = api.users.stored
  expect(ada).toMatchObject({ createdBy: admin.id, updatedBy: admin.id })
})

test('lets the new account sign in with the initial password', async () => {
  const api = buildTestApp()
  const created = await createUser(api, { username: 'ada', role: 'user' })

  const headers = await signIn(api, 'ada', created.json().initialPassword)

  const response = await api.app.inject({
    method: 'GET',
    url: '/api/auth/me',
    headers,
  })
  expect(response.json().mustChangePassword).toBe(true)
})

test('lists the accounts without their password hashes', async () => {
  const api = buildTestApp()
  await createUser(api, { username: 'ada', role: 'user' })

  const response = await api.app.inject({
    method: 'GET',
    url: '/api/users',
    headers: await signIn(api, 'admin0', 'correct horse'),
  })

  expect(response.statusCode).toBe(200)
  expect(
    response.json().map((user: { username: string }) => user.username),
  ).toEqual(['ada', 'admin0'])
  expect(response.body).not.toContain('scrypt')
})

test.each(['GET', 'POST'] as const)(
  'does not let the user role %s accounts',
  async (method) => {
    const api = buildTestApp()

    const response = await api.app.inject({
      method,
      url: '/api/users',
      headers: await signedIn(api, { role: 'user' }),
      payload: { username: 'ada', role: 'admin' },
    })

    expect(response.statusCode).toBe(403)
    expect(api.users.stored).toHaveLength(1)
  },
)

test('does not let an admin with an initial password create accounts', async () => {
  const api = buildTestApp()

  const response = await api.app.inject({
    method: 'POST',
    url: '/api/users',
    headers: await signedIn(api, { role: 'admin', mustChangePassword: true }),
    payload: { username: 'ada', role: 'user' },
  })

  expect(response.statusCode).toBe(403)
})

test('rejects a username that is taken', async () => {
  const api = buildTestApp()
  await createUser(api, { username: 'ada', role: 'user' })

  const response = await api.app.inject({
    method: 'POST',
    url: '/api/users',
    headers: await signIn(api, 'admin0', 'correct horse'),
    payload: { username: 'ada', role: 'admin' },
  })

  expect(response.statusCode).toBe(409)
  expect(response.json().code).toBe('username_taken')
})

test.each([
  ['a missing username', { role: 'user' }],
  ['a username that is too short', { username: 'ab', role: 'user' }],
  ['a username with a space', { username: 'ada l', role: 'user' }],
  ['an uppercase username', { username: 'Ada', role: 'user' }],
  ['an unknown role', { username: 'ada', role: 'owner' }],
])('rejects %s', async (_name, payload) => {
  const api = buildTestApp()

  const response = await createUser(api, payload)

  expect(response.statusCode).toBe(400)
  expect(api.users.stored).toHaveLength(1)
})

test('ignores a password sent by the caller', async () => {
  const api = buildTestApp()

  const response = await createUser(api, {
    username: 'ada',
    role: 'user',
    password: 'chosen by the caller',
  })

  expect(response.statusCode).toBe(201)
  expect(
    await verifyPassword(
      'chosen by the caller',
      api.users.stored[1].passwordHash,
    ),
  ).toBe(false)
})

// Signs in an admin and a user, and returns what the admin needs to
// manage that user.
async function adminAndUser(api: TestApp) {
  const admin = await signedIn(api, { role: 'admin' })
  const user = await signedIn(api, { role: 'user' })
  const [adminAccount, userAccount] = api.users.stored
  const post = (id: string, action: string, headers = admin) =>
    api.app.inject({
      method: 'POST',
      url: `/api/users/${id}/${action}`,
      headers,
    })
  const tasksOf = (headers: { cookie: string }) =>
    api.app.inject({ method: 'GET', url: '/api/tasks', headers })
  return { admin, user, adminAccount, userAccount, post, tasksOf }
}

test('resets a password to a new initial one that must be changed', async () => {
  const api = buildTestApp()
  const { userAccount, post } = await adminAndUser(api)

  const response = await post(userAccount.id, 'password-reset')

  expect(response.statusCode).toBe(200)
  const { user, initialPassword } = response.json()
  expect(user).toMatchObject({ username: 'user1', mustChangePassword: true })
  expect(userAccount.updatedBy).toBe(api.users.stored[0].id)

  const old = await api.app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { username: 'user1', password: 'correct horse' },
  })
  expect(old.statusCode).toBe(401)
  const headers = await signIn(api, 'user1', initialPassword)
  const me = await api.app.inject({
    method: 'GET',
    url: '/api/auth/me',
    headers,
  })
  expect(me.json().mustChangePassword).toBe(true)
})

test('signs the account out when its password is reset', async () => {
  const api = buildTestApp()
  const { user, userAccount, post, tasksOf } = await adminAndUser(api)

  await post(userAccount.id, 'password-reset')

  expect((await tasksOf(user)).statusCode).toBe(401)
})

test('deactivating signs the account out and blocks its sign-in', async () => {
  const api = buildTestApp()
  const { user, userAccount, post, tasksOf } = await adminAndUser(api)

  const response = await post(userAccount.id, 'deactivate')

  expect(response.statusCode).toBe(200)
  expect(response.json().active).toBe(false)
  expect((await tasksOf(user)).statusCode).toBe(401)
  const login = await api.app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { username: 'user1', password: 'correct horse' },
  })
  expect(login.statusCode).toBe(403)
  expect(login.json().code).toBe('account_deactivated')
  expect(login.cookies).toEqual([])
})

test('does not tell someone with a wrong password that an account is deactivated', async () => {
  const api = buildTestApp()
  const { userAccount, post } = await adminAndUser(api)
  await post(userAccount.id, 'deactivate')

  const login = await api.app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { username: 'user1', password: 'wrong' },
  })

  expect(login.statusCode).toBe(401)
})

test('activating lets the account sign in again with its password', async () => {
  const api = buildTestApp()
  const { userAccount, post, tasksOf } = await adminAndUser(api)
  await post(userAccount.id, 'deactivate')

  const response = await post(userAccount.id, 'activate')

  expect(response.json().active).toBe(true)
  const headers = await signIn(api, 'user1', 'correct horse')
  expect((await tasksOf(headers)).statusCode).toBe(200)
})

test.each(['password-reset', 'deactivate', 'activate'])(
  'does not let the user role %s an account',
  async (action) => {
    const api = buildTestApp()
    const { user, adminAccount, post } = await adminAndUser(api)
    const before = { ...adminAccount }

    const response = await post(adminAccount.id, action, user)

    expect(response.statusCode).toBe(403)
    expect(adminAccount).toEqual(before)
  },
)

test.each(['password-reset', 'deactivate'])(
  'does not let an admin %s their own account',
  async (action) => {
    const api = buildTestApp()
    const { adminAccount, post } = await adminAndUser(api)
    const before = { ...adminAccount }

    const response = await post(adminAccount.id, action)

    expect(response.statusCode).toBe(400)
    expect(response.json().code).toBe('own_account')
    expect(adminAccount).toEqual(before)
  },
)

test.each([
  ['an unknown account', '99999999-0000-4000-8000-000000000000', 404],
  ['an id that is not one', 'everyone', 400],
])('answers a reset for %s with an error', async (_name, id, status) => {
  const api = buildTestApp()
  const { post } = await adminAndUser(api)

  const response = await post(id, 'password-reset')

  expect(response.statusCode).toBe(status)
})
