import { Moon, Sun } from 'lucide-react'
import { chooseTheme, useTheme } from './theme.ts'

export default function ThemeToggle() {
  const other = useTheme() === 'dark' ? 'light' : 'dark'
  const label = `Switch to the ${other} theme`
  const Icon = other === 'light' ? Sun : Moon
  return (
    <button
      type="button"
      className="btn btn-ghost btn-icon"
      aria-label={label}
      title={label}
      onClick={() => chooseTheme(other)}
    >
      <Icon aria-hidden="true" />
    </button>
  )
}
