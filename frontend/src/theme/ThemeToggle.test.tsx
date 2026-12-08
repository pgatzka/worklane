import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { expect, test } from 'vitest'
import ThemeToggle from './ThemeToggle.tsx'

test('switches the theme and remembers it', async () => {
  document.documentElement.dataset.theme = 'dark'
  const user = userEvent.setup()
  render(<ThemeToggle />)

  await user.click(
    screen.getByRole('button', { name: 'Switch to the light theme' }),
  )
  expect(document.documentElement.dataset.theme).toBe('light')
  expect(localStorage.getItem('worklane-theme')).toBe('light')

  await user.click(
    screen.getByRole('button', { name: 'Switch to the dark theme' }),
  )
  expect(document.documentElement.dataset.theme).toBe('dark')
})
