import { act, screen, waitFor } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { request } from '../api/http.ts'
import { anna, heading, mockBackend, openApp, refusal } from '../testing.tsx'
import CrashedPage from './CrashedPage.tsx'
import SignedIn from './SignedIn.tsx'

test('shows "not found" for an unknown address', async () => {
  mockBackend({ 'GET /api/me': anna })
  openApp('/nothing/here')

  expect(await heading('Page not found')).toBeTruthy()
  expect(document.title).toBe('Page not found – worklane')
})

test('moves the focus and announces the page when it changes', async () => {
  mockBackend({ 'GET /api/me': anna })
  const { user } = openApp('/nothing')
  await heading('Page not found')
  await user.click(screen.getByRole('link', { name: 'anna' }))

  await heading('Profile')
  expect(document.activeElement).toBe(screen.getByRole('main'))
  expect(await screen.findByText('Profile – worklane')).toBeTruthy()
})

test('opens the next page at its top', async () => {
  const scrollTo = vi.spyOn(window, 'scrollTo')
  mockBackend({ 'GET /api/me': anna })
  const { user } = openApp('/nothing')
  await heading('Page not found')
  scrollTo.mockClear()
  await user.click(screen.getByRole('link', { name: 'anna' }))
  await heading('Profile')

  expect(scrollTo).toHaveBeenCalledWith(0, 0)
})

test('skips to the content', async () => {
  mockBackend({ 'GET /api/me': anna })
  const { user } = openApp('/profile')
  await heading('Profile')
  await user.tab()
  expect(document.activeElement?.textContent).toBe('Skip to the content')
  await user.keyboard('{Enter}')

  expect(document.activeElement).toBe(screen.getByRole('main'))
})

test('signs out with a form that carries the CSRF token', async () => {
  document.cookie = 'XSRF-TOKEN=token-2'
  mockBackend({ 'GET /api/me': anna })
  const { user } = openApp('/profile')
  const button = await screen.findByRole('button', { name: 'Sign out' })
  const form = button.closest('form')!
  const submitted = vi.fn((event: Event) => event.preventDefault())
  document.addEventListener('submit', submitted, { once: true })
  await user.click(button)

  expect(submitted).toHaveBeenCalledOnce()
  expect(form.getAttribute('action')).toBe('/sign-out')
  expect(form.method).toBe('post')
  expect(new FormData(form).get('_csrf')).toBe('token-2')
})

test('keeps the page and says so when the session ends', async () => {
  mockBackend({
    'GET /api/me': anna,
    'GET /api/other': refusal(401, 'not_signed_in'),
  })
  const { user } = openApp('/profile')
  await heading('Profile')
  await act(() => request('/api/other').catch(() => {}))

  expect(
    screen.getByRole('dialog', { name: 'Your session has ended' }),
  ).toBeTruthy()
  expect(
    screen.getByRole('link', { name: 'Sign in' }).getAttribute('href'),
  ).toBe('/sign-in?to=%2F')

  await user.click(screen.getByRole('button', { name: 'Close' }))
  expect(screen.queryByRole('dialog')).toBeNull()
})

test('a page that crashes leaves the shell alone', async () => {
  vi.spyOn(console, 'error').mockImplementation(() => {})
  mockBackend({ 'GET /api/me': anna })
  function Broken(): never {
    throw new Error('broken')
  }
  openApp('/', [
    {
      Component: SignedIn,
      children: [
        { index: true, Component: Broken, ErrorBoundary: CrashedPage },
      ],
    },
  ])

  expect(await heading('This page has stopped working')).toBeTruthy()
  await waitFor(() =>
    expect(screen.getByRole('button', { name: 'Sign out' })).toBeTruthy(),
  )
})
