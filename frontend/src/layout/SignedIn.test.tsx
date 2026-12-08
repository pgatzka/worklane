import { screen, waitFor } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test, vi } from 'vitest'
import {
  anna,
  heading,
  mockBackend,
  noAnswer,
  openApp,
  refusal,
} from '../testing.tsx'

test('sends the browser to the sign-in without a session', async () => {
  const replace = vi.fn()
  vi.stubGlobal('location', {
    pathname: '/projects/1',
    search: '?a=b',
    replace,
  })
  mockBackend({ 'GET /api/me': refusal(401, 'not_signed_in') })
  openApp('/profile')

  await waitFor(() =>
    expect(replace).toHaveBeenCalledWith('/sign-in?to=%2Fprojects%2F1%3Fa%3Db'),
  )
  expect(screen.queryByRole('alert')).toBeNull()
})

test('offers to try again when the server does not answer', async () => {
  const answers: Record<string, unknown> = { 'GET /api/me': noAnswer }
  mockBackend(answers)
  openApp('/profile')

  expect((await screen.findByRole('alert')).textContent).toContain(
    'Could not load your account',
  )
  answers['GET /api/me'] = anna
  await userEvent.click(screen.getByRole('button', { name: 'Try again' }))

  expect(await heading('Profile')).toBeTruthy()
})
