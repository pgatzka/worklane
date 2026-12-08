import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import App from './App.tsx'

afterEach(cleanup)

test('renders the theme preview page', () => {
  render(<App />)

  const heading = screen.getByRole('heading', { name: 'Theme preview' })

  expect(heading.tagName).toBe('H1')
})
