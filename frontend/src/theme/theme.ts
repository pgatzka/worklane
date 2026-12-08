import { useSyncExternalStore } from 'react'

type Theme = 'dark' | 'light'

// The inline script in index.html reads the same key before the first
// paint.
const STORAGE_KEY = 'worklane-theme'

const listeners = new Set<() => void>()

function show(theme: Theme) {
  document.documentElement.dataset.theme = theme
  listeners.forEach((notify) => notify())
}

function chosenTheme() {
  try {
    return localStorage.getItem(STORAGE_KEY)
  } catch {
    return null
  }
}

export function chooseTheme(theme: Theme) {
  try {
    localStorage.setItem(STORAGE_KEY, theme)
  } catch {
    // Storage is blocked; the choice holds until the page is closed.
  }
  show(theme)
}

function subscribe(notify: () => void) {
  // Until the user chooses a theme, it follows the one of the system.
  const system = window.matchMedia('(prefers-color-scheme: light)')
  const follow = () => {
    if (chosenTheme() === null) {
      show(system.matches ? 'light' : 'dark')
    }
  }
  listeners.add(notify)
  system.addEventListener('change', follow)
  return () => {
    listeners.delete(notify)
    system.removeEventListener('change', follow)
  }
}

export function useTheme(): Theme {
  return useSyncExternalStore(subscribe, () =>
    document.documentElement.dataset.theme === 'light' ? 'light' : 'dark',
  )
}
