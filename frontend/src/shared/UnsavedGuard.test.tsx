import { screen } from '@testing-library/react'
import { Link } from 'react-router'
import { expect, test } from 'vitest'
import { mockBackend, openApp } from '../testing.tsx'
import { LEAVE } from './leave.ts'
import UnsavedGuard from './UnsavedGuard.tsx'
import { useUnsavedChanges } from './unsavedStore.ts'

function Form({ changed }: { changed: boolean }) {
  useUnsavedChanges(changed)
  return null
}

function open(changed: boolean) {
  mockBackend({})
  return openApp('/a', [
    {
      path: '/a',
      element: (
        <>
          <UnsavedGuard />
          <Form changed={false} />
          <Form changed={changed} />
          <Link to="/b">Next</Link>
          <Link to="/b" state={LEAVE}>
            Saved
          </Link>
        </>
      ),
    },
    { path: '/b', element: <p>Page b</p> },
  ])
}

test('asks before unsaved changes are lost', async () => {
  const { user } = open(true)
  await user.click(screen.getByRole('link', { name: 'Next' }))
  await user.click(screen.getByRole('button', { name: 'Stay' }))
  expect(screen.queryByText('Page b')).toBeNull()
  expect(document.activeElement?.textContent).toBe('Next')

  await user.click(screen.getByRole('link', { name: 'Next' }))
  await user.click(screen.getByRole('button', { name: 'Leave' }))
  expect(await screen.findByText('Page b')).toBeTruthy()
})

test('asks before the tab is closed', () => {
  open(true)
  const event = new Event('beforeunload', { cancelable: true })
  window.dispatchEvent(event)
  expect(event.defaultPrevented).toBe(true)
})

test('does not ask when nothing is lost', async () => {
  const { user } = open(false)
  await user.click(screen.getByRole('link', { name: 'Next' }))
  expect(await screen.findByText('Page b')).toBeTruthy()
})

test('does not ask when the page itself leads on', async () => {
  const { user } = open(true)
  await user.click(screen.getByRole('link', { name: 'Saved' }))
  expect(await screen.findByText('Page b')).toBeTruthy()
})
