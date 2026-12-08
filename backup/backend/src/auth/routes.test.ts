import { expect, test } from 'vitest'
import { addUser, buildTestApp, signedIn, signIn } from '../testing.ts'
import { verifyPassword } from './passwords.ts'

type TestApp = ReturnType<typeof buildTestApp>

function login(api: TestApp, username: string, password: string) {
  return api.app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { username, password },
  })
}

function changePassword(
  api: TestApp,
  headers: { cookie: string },
  currentPassword: string,
  newPassword: string,
) {
  return api.app.inject({
    method: 'POST',
    url: '/api/auth/password',
    headers,
    payload: { currentPassword, newPassword },
  })
}

function me(api: TestApp, headers: { cookie: string }) {
  return api.app.inject({ method: 'GET', url: '/api/auth/me', headers })
}

test('signs in and sets a session cookie that scripts cannot read', async () => {
  const api = buildTestApp()
  await addUser(api, 'ada', 'correct horse')

  const response = await login(api, 'ada', 'correct horse')

  expect(response.statusCode).toBe(200)
  expect(response.json()).toMatchObject({ username: 'ada', role: 'user' })
  expect(response.cookies[0]).toMatchObject({
    name: 'worklane_session',
    httpOnly: true,
    sameSite: 'Strict',
    path: '/',
  })
})

test('never sends the password hash', async () => {
  const api = buildTestApp()
  await addUser(api, 'ada', 'correct horse')

  const response = await login(api, 'ada', 'correct horse')

  expect(response.body).not.toContain('scrypt')
  expect(response.json()).not.toHaveProperty('passwordHash')
})

test('stores only a hash of the session token', async () => {
  const api = buildTestApp()
  await addUser(api, 'ada', 'correct horse')

  const response = await login(api, 'ada', 'correct horse')

  expect(api.sessions.stored).toHaveLength(1)
  expect(api.sessions.stored[0].tokenHash).not.toBe(response.cookies[0].value)
})

test('ignores case and surrounding spaces in the username', async () => {
  const api = buildTestApp()
  await addUser(api, 'ada', 'correct horse')

  const response = await login(api, ' Ada ', 'correct horse')

  expect(response.statusCode).toBe(200)
})

test.each([
  ['a wrong password', 'ada', 'wrong'],
  ['an unknown username', 'bob', 'correct horse'],
])('rejects %s with the same answer', async (_name, username, password) => {
  const api = buildTestApp()
  await addUser(api, 'ada', 'correct horse')

  const response = await login(api, username, password)

  expect(response.statusCode).toBe(401)
  expect(response.json().message).toBe('Wrong username or password.')
  expect(response.cookies).toEqual([])
})

test.each([
  ['GET', '/api/tasks'],
  ['POST', '/api/tasks'],
  ['GET', '/api/users'],
  ['POST', '/api/users'],
  ['GET', '/api/auth/me'],
  ['POST', '/api/auth/password'],
  ['GET', '/api/unknown'],
] as const)('answers %s %s with 401 when signed out', async (method, url) => {
  const { app } = buildTestApp()

  const response = await app.inject({ method, url, payload: {} })

  expect(response.statusCode).toBe(401)
})

test('rejects a session cookie that was made up', async () => {
  const api = buildTestApp()

  const response = await me(api, { cookie: 'worklane_session=guess' })

  expect(response.statusCode).toBe(401)
})

test('rejects a session that has expired', async () => {
  const api = buildTestApp()
  const headers = await signedIn(api)
  api.sessions.stored[0].expiresAt = new Date(Date.now() - 1000)

  const response = await me(api, headers)

  expect(response.statusCode).toBe(401)
})

test('ends the session on sign-out', async () => {
  const api = buildTestApp()
  const headers = await signedIn(api)

  const response = await api.app.inject({
    method: 'POST',
    url: '/api/auth/logout',
    headers,
  })

  expect(response.statusCode).toBe(204)
  expect(api.sessions.stored).toEqual([])
  expect((await me(api, headers)).statusCode).toBe(401)
})

test('blocks everything but the password change until the initial password is replaced', async () => {
  const api = buildTestApp()
  await addUser(api, 'ada', 'initial-password', { mustChangePassword: true })
  const headers = await signIn(api, 'ada', 'initial-password')

  const blocked = await api.app.inject({
    method: 'GET',
    url: '/api/tasks',
    headers,
  })
  expect(blocked.statusCode).toBe(403)
  expect(blocked.json().code).toBe('password_change_required')
  expect((await me(api, headers)).json().mustChangePassword).toBe(true)

  const changed = await changePassword(
    api,
    headers,
    'initial-password',
    'my own password',
  )
  expect(changed.statusCode).toBe(200)
  expect(changed.json().mustChangePassword).toBe(false)

  const allowed = await api.app.inject({
    method: 'GET',
    url: '/api/tasks',
    headers,
  })
  expect(allowed.statusCode).toBe(200)
})

test('stores the new password as a hash and accepts it at the next sign-in', async () => {
  const api = buildTestApp()
  await addUser(api, 'ada', 'correct horse')
  const headers = await signIn(api, 'ada', 'correct horse')

  await changePassword(api, headers, 'correct horse', 'battery staple')

  const { passwordHash } = api.users.stored[0]
  expect(passwordHash).not.toContain('battery staple')
  expect(await verifyPassword('battery staple', passwordHash)).toBe(true)
  expect((await login(api, 'ada', 'correct horse')).statusCode).toBe(401)
  expect((await login(api, 'ada', 'battery staple')).statusCode).toBe(200)
})

test('signs out the other sessions when the password changes', async () => {
  const api = buildTestApp()
  await addUser(api, 'ada', 'correct horse')
  const other = await signIn(api, 'ada', 'correct horse')
  const current = await signIn(api, 'ada', 'correct horse')

  await changePassword(api, current, 'correct horse', 'battery staple')

  expect((await me(api, other)).statusCode).toBe(401)
  expect((await me(api, current)).statusCode).toBe(200)
})

test.each([
  ['a wrong current password', 'wrong', 'battery staple'],
  ['a new password that is too short', 'correct horse', 'short'],
  ['the current password as the new one', 'correct horse', 'correct horse'],
])('does not change the password with %s', async (_name, current, next) => {
  const api = buildTestApp()
  await addUser(api, 'ada', 'correct horse')
  const headers = await signIn(api, 'ada', 'correct horse')
  const before = api.users.stored[0].passwordHash

  const response = await changePassword(api, headers, current, next)

  expect(response.statusCode).toBe(400)
  expect(api.users.stored[0].passwordHash).toBe(before)
})

test('gives a new account the default icon', async () => {
  const api = buildTestApp()

  const response = await me(api, await signedIn(api))

  expect(response.json()).toMatchObject({
    avatarIcon: 'user',
    avatarColor: 'blue',
  })
})

test('lets an account choose its icon and color', async () => {
  const api = buildTestApp()
  const headers = await signedIn(api)

  const response = await api.app.inject({
    method: 'POST',
    url: '/api/auth/avatar',
    headers,
    payload: { avatarIcon: 'rocket', avatarColor: 'green' },
  })

  expect(response.statusCode).toBe(200)
  const chosen = { avatarIcon: 'rocket', avatarColor: 'green' }
  expect(response.json()).toMatchObject(chosen)
  expect((await me(api, headers)).json()).toMatchObject(chosen)
  expect(api.users.stored[0].updatedBy).toBe(api.users.stored[0].id)
})

test('rejects an icon that is not on the list', async () => {
  const api = buildTestApp()

  const response = await api.app.inject({
    method: 'POST',
    url: '/api/auth/avatar',
    headers: await signedIn(api),
    payload: { avatarIcon: 'skull', avatarColor: 'green' },
  })

  expect(response.statusCode).toBe(400)
  expect(api.users.stored[0].avatarIcon).toBe('user')
})
