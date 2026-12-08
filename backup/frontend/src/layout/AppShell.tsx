import {
  Folder,
  FolderKanban,
  ListTodo,
  LogOut,
  SquareKanban,
  Users,
} from 'lucide-react'
import type { LucideIcon } from 'lucide-react'
import type { ReactNode } from 'react'
import type { User } from '../auth/api.ts'
import Avatar from '../profile/Avatar.tsx'
import { projectHref } from '../projects/api.ts'
import type { Project } from '../projects/api.ts'
import './AppShell.css'

// 'project' is the page of one project; it has no entry of its own.
export type Page = 'tasks' | 'projects' | 'project' | 'users' | 'profile'

type Props = {
  user: User
  page: Page
  /** The project whose page is open, when page is 'project'. */
  openProjectId?: string
  /** The projects that the account has marked as favorites. */
  favorites: Project[]
  signOutFailed: boolean
  onSignOut: () => void
  children: ReactNode
}

const pageHref: Record<Exclude<Page, 'project'>, string> = {
  tasks: '#',
  projects: '#projects',
  users: '#users',
  profile: '#profile',
}

export default function AppShell({
  user,
  page,
  openProjectId,
  favorites,
  signOutFailed,
  onSignOut,
  children,
}: Props) {
  // An open project is shown as its favorite entry when it has one, and
  // as part of the projects otherwise.
  const openFavorite =
    page === 'project' &&
    favorites.some((project) => project.id === openProjectId)
  const current: Page = page === 'project' && !openFavorite ? 'projects' : page

  function navLink(
    target: Exclude<Page, 'project'>,
    label: string,
    Icon: LucideIcon,
  ) {
    return (
      <a
        className="sidebar-link"
        href={pageHref[target]}
        aria-current={current === target ? 'page' : undefined}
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
          {navLink('projects', 'Projects', FolderKanban)}
          {user.role === 'admin' && navLink('users', 'Users', Users)}

          <section
            className="sidebar-section"
            aria-labelledby="sidebar-favorites"
          >
            <h2 id="sidebar-favorites" className="sidebar-heading">
              Favorite projects
            </h2>
            {favorites.length === 0 ? (
              <p className="sidebar-hint">Star a project to keep it here.</p>
            ) : (
              <ul className="sidebar-list">
                {favorites.map((project) => (
                  <li key={project.id}>
                    <a
                      className="sidebar-link"
                      href={projectHref(project)}
                      title={project.name}
                      aria-current={
                        openFavorite && project.id === openProjectId
                          ? 'page'
                          : undefined
                      }
                    >
                      <Folder aria-hidden="true" />
                      <span className="sidebar-link-text">{project.name}</span>
                    </a>
                  </li>
                ))}
              </ul>
            )}
          </section>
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
