import { useEffect, useState } from 'react'

export type Theme = 'dark' | 'light'

// The same key is read by the inline script in index.html, which applies
// the stored theme before the first paint.
const STORAGE_KEY = 'worklane-theme'

function currentTheme(): Theme {
  return document.documentElement.dataset.theme === 'light' ? 'light' : 'dark'
}

export function useTheme() {
  const [theme, setTheme] = useState<Theme>(currentTheme)

  useEffect(() => {
    document.documentElement.dataset.theme = theme
    localStorage.setItem(STORAGE_KEY, theme)
  }, [theme])

  return [theme, setTheme] as const
}
