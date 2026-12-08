import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import ThemePreview from './ThemePreview.tsx'

afterEach(() => {
  cleanup()
  localStorage.clear()
  delete document.documentElement.dataset.theme
})

test('starts in the dark theme', () => {
  render(<ThemePreview />)

  expect(document.documentElement.dataset.theme).toBe('dark')
  expect(
    screen.getByRole('button', { name: 'Dark' }).getAttribute('aria-pressed'),
  ).toBe('true')
})

test('switches to the light theme and remembers it', () => {
  render(<ThemePreview />)

  fireEvent.click(screen.getByRole('button', { name: 'Light' }))

  expect(document.documentElement.dataset.theme).toBe('light')
  expect(localStorage.getItem('worklane-theme')).toBe('light')
})

test('filters the task list to done tasks', () => {
  render(<ThemePreview />)
  const table = screen.getByRole('table')

  expect(table.textContent).toContain('WL-131')

  fireEvent.click(screen.getByRole('button', { name: 'Done' }))

  expect(table.textContent).toContain('WL-119')
  expect(table.textContent).not.toContain('WL-131')
})
