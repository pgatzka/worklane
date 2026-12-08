import { render, screen } from '@testing-library/react'
import userEvent from '@testing-library/user-event'
import { useState } from 'react'
import { expect, test, vi } from 'vitest'
import { NoAnswerError } from '../api/errors.ts'
import ConfirmDialog from './ConfirmDialog.tsx'

function Example({
  onConfirm = () => {},
  ...props
}: {
  onConfirm?: () => void
  pending?: boolean
  error?: unknown
}) {
  const [open, setOpen] = useState(false)
  return (
    <>
      <button onClick={() => setOpen(true)}>Open</button>
      {open && (
        <ConfirmDialog
          title="Delete it?"
          confirmLabel="Delete"
          onConfirm={onConfirm}
          onCancel={() => setOpen(false)}
          {...props}
        >
          It is gone for good.
        </ConfirmDialog>
      )}
    </>
  )
}

test('takes the focus and gives it back on Escape', async () => {
  const user = userEvent.setup()
  render(<Example />)
  await user.click(screen.getByRole('button', { name: 'Open' }))

  const dialog = screen.getByRole('dialog', { name: 'Delete it?' })
  expect(dialog.contains(document.activeElement)).toBe(true)

  await user.keyboard('{Escape}')
  expect(screen.queryByRole('dialog')).toBeNull()
  expect(document.activeElement?.textContent).toBe('Open')
})

test('confirms', async () => {
  const onConfirm = vi.fn()
  const user = userEvent.setup()
  render(<Example onConfirm={onConfirm} />)
  await user.click(screen.getByRole('button', { name: 'Open' }))
  await user.click(screen.getByRole('button', { name: 'Delete' }))

  expect(onConfirm).toHaveBeenCalledOnce()
})

test('cannot be pressed or closed while the action runs', async () => {
  const user = userEvent.setup()
  render(<Example pending />)
  await user.click(screen.getByRole('button', { name: 'Open' }))

  for (const name of ['Cancel', 'Delete']) {
    expect(
      screen.getByRole<HTMLButtonElement>('button', { name }).disabled,
    ).toBe(true)
  }
  await user.keyboard('{Escape}')
  expect(screen.getByRole('dialog')).toBeTruthy()
})

test('says why the action failed', async () => {
  const user = userEvent.setup()
  render(<Example error={new NoAnswerError()} />)
  await user.click(screen.getByRole('button', { name: 'Open' }))

  expect(screen.getByRole('alert').textContent).toContain(
    'Check your connection',
  )
})
