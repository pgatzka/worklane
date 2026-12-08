import { useEffect } from 'react'
import { useBlocker } from 'react-router'
import ConfirmDialog from './ConfirmDialog.tsx'
import type { LEAVE } from './leave.ts'

type Props = { when: boolean }

/** Asks before the user leaves the page, as long as `when` is true. */
export default function UnsavedChanges({ when }: Props) {
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      when &&
      currentLocation.pathname !== nextLocation.pathname &&
      (nextLocation.state as typeof LEAVE | null)?.leave !== true,
  )

  // Closing the tab or following a link out of the app.
  useEffect(() => {
    if (!when) {
      return
    }
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [when])

  if (blocker.state !== 'blocked') {
    return null
  }
  return (
    <ConfirmDialog
      title="Leave without saving?"
      confirmLabel="Leave"
      cancelLabel="Stay"
      onConfirm={() => blocker.proceed()}
      onCancel={() => blocker.reset()}
    >
      Your changes on this page are not saved and will be lost.
    </ConfirmDialog>
  )
}
