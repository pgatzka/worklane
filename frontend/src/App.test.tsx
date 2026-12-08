import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import App from './App.tsx'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  window.location.hash = ''
})

test('renders the tasks page', async () => {
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => Response.json([])),
  )

  render(<App />)

  const heading = await screen.findByRole('heading', { name: 'Tasks' })

  expect(heading.tagName).toBe('H1')
})

test('renders the theme preview at #theme-preview', () => {
  window.location.hash = '#theme-preview'

  render(<App />)

  expect(screen.getByRole('heading', { name: 'Theme preview' })).toBeTruthy()
})
