import { useTheme } from './useTheme.ts'

export default function ThemeToggle() {
  const [theme, setTheme] = useTheme()

  return (
    <div className="segmented" role="group" aria-label="Color theme">
      <button
        type="button"
        aria-pressed={theme === 'dark'}
        onClick={() => setTheme('dark')}
      >
        Dark
      </button>
      <button
        type="button"
        aria-pressed={theme === 'light'}
        onClick={() => setTheme('light')}
      >
        Light
      </button>
    </div>
  )
}
