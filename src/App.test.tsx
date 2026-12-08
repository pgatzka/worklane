import { cleanup, render, screen } from '@testing-library/react'
import { afterEach, expect, test } from 'vitest'
import App from './App.tsx'

afterEach(cleanup)

test('renders the hello world heading', () => {
  render(<App />)

  const heading = screen.getByRole('heading', { name: 'Hello, world!' })

  expect(heading.tagName).toBe('H1')
})
