import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import ThemePreview from './ThemePreview.tsx'

afterEach(() => {
  cleanup()
})

test('filters the task list to done tasks', () => {
  render(<ThemePreview />)
  const table = screen.getByRole('table')

  expect(table.textContent).toContain('WL-131')

  fireEvent.click(screen.getByRole('button', { name: 'Done' }))

  expect(table.textContent).toContain('WL-119')
  expect(table.textContent).not.toContain('WL-131')
})
