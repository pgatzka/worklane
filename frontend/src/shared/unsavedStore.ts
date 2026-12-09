import { useEffect, useId, useSyncExternalStore } from 'react'

// The forms on the page that have changes that are not saved.
const forms = new Set<string>()
const listeners = new Set<() => void>()

function notify() {
  listeners.forEach((listener) => listener())
}

/** Has the shell ask before the user leaves the page, as long as `when`. */
export function useUnsavedChanges(when: boolean) {
  const id = useId()
  useEffect(() => {
    if (!when) {
      return
    }
    forms.add(id)
    notify()
    return () => {
      forms.delete(id)
      notify()
    }
  }, [id, when])
}

function subscribe(listener: () => void) {
  listeners.add(listener)
  return () => listeners.delete(listener)
}

export function useHasUnsavedChanges() {
  return useSyncExternalStore(subscribe, () => forms.size > 0)
}
