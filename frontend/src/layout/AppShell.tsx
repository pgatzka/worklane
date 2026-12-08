import { ListTodo, LogOut, SquareKanban, Users } from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import type { User } from '../auth/api.ts'
import Avatar from '../profile/Avatar.tsx'
import './AppShell.css'

export type Page = 'tasks' | 'users' | 'profile'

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
  profile: '#profile',
}

export default function AppShell({
  user,
  page,
  signOutFailed,
  onSignOut,
  children,
}: Props) {
  function navLink(target: Page, label: string, Icon: LucideIcon) {
    return (
      <a
        className="sidebar-link"
        href={pageHref[target]}
        aria-current={page === target ? 'page' : undefined}
      >
        <Icon aria-hidden="true" />
        {label}
      </a>
    )
  }

  return (
    <div className="shell">
      <aside className="sidebar">
        <div className="sidebar-brand">
          <span className="sidebar-logo">
            <SquareKanban aria-hidden="true" />
          </span>
          <span className="mono">worklane</span>
        </div>

        <nav className="sidebar-nav" aria-label="Main">
          {navLink('tasks', 'Tasks', ListTodo)}
          {user.role === 'admin' && navLink('users', 'Users', Users)}
        </nav>

        <div className="sidebar-account">
          <a
            className="sidebar-link sidebar-user"
            href={pageHref.profile}
            aria-current={page === 'profile' ? 'page' : undefined}
            title="Your profile"
          >
            <Avatar icon={user.avatarIcon} color={user.avatarColor} />
            <span className="sidebar-username">{user.username}</span>
          </a>
          <button
            type="button"
            className="btn btn-ghost btn-icon"
            aria-label="Sign out"
            title="Sign out"
            onClick={onSignOut}
          >
            <LogOut aria-hidden="true" />
          </button>
        </div>
      </aside>

      <div className="shell-content">
        {signOutFailed && (
          <div className="alert alert-danger" role="alert">
            <span className="alert-title">Could not sign out</span>
            <span>You are still signed in on this device. Try again.</span>
          </div>
        )}

        {children}
      </div>
    </div>
  )
}
