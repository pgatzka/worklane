import type { ReactNode } from 'react'
import type { User } from '../auth/api.ts'
import ThemeToggle from '../theme/ThemeToggle.tsx'
import './AppShell.css'

export type Page = 'tasks' | 'users' | 'password'

type Props = {
  user: User
  page: Page
  signOutFailed: boolean
  onSignOut: () => void
  children: ReactNode
}

const pageHref: Record<Page, string> = {
  tasks: '#',
  users: '#users',
  password: '#password',
}

export default function AppShell({
  user,
  page,
  signOutFailed,
  onSignOut,
  children,
}: Props) {
  function link(target: Page, label: string) {
    return (
      <a
        href={pageHref[target]}
        aria-current={page === target ? 'page' : undefined}
      >
        {label}
      </a>
    )
  }

  return (
    <div className="shell">
      <header className="shell-header">
        <div className="shell-group">
          <span className="shell-brand mono">worklane</span>
          <nav className="shell-nav" aria-label="Main">
            {link('tasks', 'Tasks')}
            {user.role === 'admin' && link('users', 'Users')}
          </nav>
        </div>
        <div className="shell-group">
          <ThemeToggle />
          <span className="shell-user muted" title="Signed in as">
            {user.username}
          </span>
          <nav className="shell-nav" aria-label="Account">
            {link('password', 'Password')}
          </nav>
          <button type="button" className="btn btn-ghost" onClick={onSignOut}>
            Sign out
          </button>
        </div>
      </header>

      {signOutFailed && (
        <div className="alert alert-danger" role="alert">
          <span className="alert-title">Could not sign out</span>
          <span>You are still signed in on this device. Try again.</span>
        </div>
      )}

      {children}
    </div>
  )
}
