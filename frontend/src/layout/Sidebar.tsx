import { SquareKanban } from 'lucide-react'
import { Link, NavLink } from 'react-router'
import type { Me } from '../api/types.ts'
import Avatar from '../profile/Avatar.tsx'
import ThemeToggle from '../theme/ThemeToggle.tsx'
import SignOutButton from './SignOutButton.tsx'

type Props = { me: Me }

export default function Sidebar({ me }: Props) {
  return (
    <header className="sidebar">
      <Link className="sidebar-brand" to="/">
        <span className="sidebar-logo">
          <SquareKanban aria-hidden="true" />
        </span>
        <span className="mono">worklane</span>
      </Link>

      <nav className="sidebar-nav" aria-label="Main"></nav>

      <div className="sidebar-account">
        <NavLink
          className="sidebar-link sidebar-user"
          to="/profile"
          title="Your profile"
        >
          <Avatar icon={me.avatarIcon} color={me.avatarColor} />
          <span className="sidebar-username">{me.username}</span>
        </NavLink>
        <ThemeToggle />
        <SignOutButton />
      </div>
    </header>
  )
}
