import { act, render, screen } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import Notice from './Notice.tsx'
import { showNotice } from './noticeStore.ts'

test('shows a confirmation and takes it away again', () => {
  vi.useFakeTimers()
  render(<Notice />)

  act(() => showNotice('Saved'))
  expect(screen.getByRole('status').textContent).toBe('Saved')

  act(() => vi.advanceTimersByTime(6_000))
  expect(screen.getByRole('status').textContent).toBe('')
})
