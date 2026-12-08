import { cleanup } from '@testing-library/react'
import { afterEach, vi } from 'vitest'
import { setSessionEnded } from './api/session.ts'

// jsdom has no media queries: the system asks for the dark theme.
window.matchMedia = (query) =>
  ({
    matches: false,
    media: query,
    addEventListener: () => {},
    removeEventListener: () => {},
  }) as unknown as MediaQueryList
window.scrollTo = () => {}
// Nor can it open a dialog.
HTMLDialogElement.prototype.showModal = function () {
  this.open = true
  this.querySelector('button')?.focus()
}
HTMLDialogElement.prototype.close = function () {
  this.open = false
}

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
  vi.useRealTimers()
  setSessionEnded(false)
  localStorage.clear()
})
