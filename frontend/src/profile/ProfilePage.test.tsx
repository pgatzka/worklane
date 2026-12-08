import { screen, waitFor } from '@testing-library/react'
import { expect, test } from 'vitest'
import { avatarIconValues, colorValues } from '../api/generated/schema.ts'
import { anna, heading, mockBackend, noAnswer, openApp } from '../testing.tsx'
import { avatarDrawing } from './avatarIcons.ts'

function checked(name: string) {
  return screen.getByRole<HTMLInputElement>('radio', { name }).checked
}

test('offers every icon and color that the backend knows', async () => {
  mockBackend({ 'GET /api/me': anna })
  openApp('/profile')
  await heading('Profile')

  expect(screen.getAllByRole('radio')).toHaveLength(
    avatarIconValues.length + colorValues.length,
  )
  expect(checked('Cat')).toBe(true)
  expect(checked('Teal')).toBe(true)
})

test('shows a choice at once and blocks another one until it is saved', async () => {
  let save: (me: unknown) => void = () => {}
  const calls = mockBackend({
    'GET /api/me': anna,
    'PUT /api/me/avatar': () => new Promise((resolve) => (save = resolve)),
  })
  const { user } = openApp('/profile')
  await heading('Profile')

  await user.click(screen.getByRole('radio', { name: 'Dog' }))
  await waitFor(() => expect(checked('Dog')).toBe(true))
  await user.click(screen.getByRole('radio', { name: 'Red' }))
  save({ ...anna, avatarIcon: 'dog' })

  await waitFor(() => expect(checked('Dog')).toBe(true))
  expect(checked('Teal')).toBe(true)
  expect(calls.filter((call) => call.body).map((call) => call.body)).toEqual([
    { icon: 'dog', color: 'teal' },
  ])
})

test('goes back to the saved icon when the server does not answer', async () => {
  mockBackend({ 'GET /api/me': anna, 'PUT /api/me/avatar': noAnswer })
  const { user } = openApp('/profile')
  await heading('Profile')
  await user.click(screen.getByRole('radio', { name: 'Dog' }))

  expect((await screen.findByRole('alert')).textContent).toContain(
    'Could not save your icon',
  )
  expect(checked('Cat')).toBe(true)
})

test('draws something for an icon it does not know', () => {
  expect(avatarDrawing('dragon' as never)).toMatchObject({ label: 'dragon' })
})

test('links to the admin console for an admin only', async () => {
  mockBackend({ 'GET /api/me': anna })
  openApp('/profile')
  await heading('Profile')
  expect(
    screen
      .getByRole('link', { name: 'Password and personal data' })
      .getAttribute('href'),
  ).toBe(anna.accountConsole)
  expect(screen.queryByRole('link', { name: 'Manage all accounts' })).toBeNull()
})

test('an admin can open the admin console', async () => {
  mockBackend({
    'GET /api/me': { ...anna, admin: true, adminConsole: 'http://kc.test/a' },
  })
  openApp('/profile')

  expect(
    (
      await screen.findByRole('link', { name: 'Manage all accounts' })
    ).getAttribute('href'),
  ).toBe('http://kc.test/a')
})
