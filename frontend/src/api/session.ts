import { useSyncExternalStore } from 'react'

// Whether the backend has answered that the session ended while a page
// was open.
let ended = false
const listeners = new Set<() => void>()

export function setSessionEnded(value: boolean) {
  ended = value
  listeners.forEach((notify) => notify())
}

function subscribe(notify: () => void) {
  listeners.add(notify)
  return () => listeners.delete(notify)
}

export function useSessionEnded() {
  return useSyncExternalStore(subscribe, () => ended)
}

/** Leads through Keycloak and back to the page that is open now. */
export function signInAddress() {
  const { pathname, search } = window.location
  return `/sign-in?to=${encodeURIComponent(pathname + search)}`
}
