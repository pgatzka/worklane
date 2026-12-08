import { expect, test } from 'vitest'
import { addUser, buildTestApp, signIn } from '../testing.ts'
import { seedAdmin } from './seed.ts'

test('creates an admin that can sign in when there is no account', async () => {
  const api = buildTestApp()

  expect(await seedAdmin(api.users, 'from the environment')).toBe(true)

  expect(api.users.stored).toHaveLength(1)
  expect(api.users.stored[0]).toMatchObject({
    username: 'admin',
    role: 'admin',
    mustChangePassword: false,
    createdBy: null,
  })
  const headers = await signIn(api, 'admin', 'from the environment')
  const response = await api.app.inject({
    method: 'GET',
    url: '/api/users',
    headers,
  })
  expect(response.statusCode).toBe(200)
})

test('creates nothing when an account exists', async () => {
  const api = buildTestApp()
  await addUser(api, 'ada', 'correct horse')

  expect(await seedAdmin(api.users, 'from the environment')).toBe(false)
  expect(await seedAdmin(api.users, undefined)).toBe(false)

  expect(api.users.stored).toHaveLength(1)
})

test('refuses to start without a password for the first account', async () => {
  const api = buildTestApp()

  await expect(seedAdmin(api.users, undefined)).rejects.toThrow(
    'ADMIN_PASSWORD',
  )
  expect(api.users.stored).toEqual([])
})
