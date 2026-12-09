import { useEffect } from 'react'
import { useBlocker } from 'react-router'
import ConfirmDialog from './ConfirmDialog.tsx'
import type { LEAVE } from './leave.ts'
import { useHasUnsavedChanges } from './unsavedStore.ts'

/**
 * Asks before unsaved changes are lost. The router allows one guard, so the
 * shell has it and the forms report to it with useUnsavedChanges.
 */
export default function UnsavedGuard() {
  const unsaved = useHasUnsavedChanges()
  const blocker = useBlocker(
    ({ currentLocation, nextLocation }) =>
      unsaved &&
      currentLocation.pathname !== nextLocation.pathname &&
      (nextLocation.state as typeof LEAVE | null)?.leave !== true,
  )

  // Closing the tab or following a link out of the app.
  useEffect(() => {
    if (!unsaved) {
      return
    }
    const warn = (event: BeforeUnloadEvent) => event.preventDefault()
    window.addEventListener('beforeunload', warn)
    return () => window.removeEventListener('beforeunload', warn)
  }, [unsaved])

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
