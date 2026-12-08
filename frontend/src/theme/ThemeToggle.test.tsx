import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import ThemeToggle from './ThemeToggle.tsx'

afterEach(() => {
  cleanup()
  localStorage.clear()
  delete document.documentElement.dataset.theme
})

test('starts in the dark theme', () => {
  render(<ThemeToggle />)

  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(
    screen.getByRole('button', { name: 'Dark' }).getAttribute('aria-pressed'),
  ).toBe('true')
})

test('switches to the light theme and remembers it', () => {
  render(<ThemeToggle />)

  fireEvent.click(screen.getByRole('button', { name: 'Light' }))

  expect(document.documentElement.dataset.theme).toBe('light')
  expect(localStorage.getItem('worklane-theme')).toBe('light')
})
