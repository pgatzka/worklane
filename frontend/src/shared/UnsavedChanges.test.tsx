import { screen } from '@testing-library/react'
import { Link } from 'react-router'
import { expect, test } from 'vitest'
import { mockBackend, openApp } from '../testing.tsx'
import { LEAVE } from './leave.ts'
import UnsavedChanges from './UnsavedChanges.tsx'

function open(when: boolean) {
  mockBackend({})
  return openApp('/a', [
    {
      path: '/a',
      element: (
        <>
          <UnsavedChanges when={when} />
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
