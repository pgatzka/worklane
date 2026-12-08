import { useSyncExternalStore } from 'react'

// A short confirmation such as "Project created". It outlives the page
// that caused it, so that a page can say it and lead to another one.
const DURATION = 6_000

let text = ''
let timer: ReturnType<typeof setTimeout> | undefined
const listeners = new Set<() => void>()

function setText(value: string) {
  text = value
  listeners.forEach((notify) => notify())
}

export function showNotice(value: string) {
  clearTimeout(timer)
  timer = setTimeout(() => setText(''), DURATION)
  setText(value)
}

function subscribe(notify: () => void) {
  listeners.add(notify)
  return () => listeners.delete(notify)
}

export function useNotice() {
  return useSyncExternalStore(subscribe, () => text)
}
