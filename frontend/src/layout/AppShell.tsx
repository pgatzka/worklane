import { useEffect, useRef, useState } from 'react'
import { Outlet, ScrollRestoration, useLocation } from 'react-router'
import { setSessionEnded, useSessionEnded } from '../api/session.ts'
import type { Me } from '../api/types.ts'
import Notice from '../shared/Notice.tsx'
import UnsavedGuard from '../shared/UnsavedGuard.tsx'
import './AppShell.css'
import SessionEndedDialog from './SessionEndedDialog.tsx'
import Sidebar from './Sidebar.tsx'

type Props = { me: Me }

/** The frame around every page. */
export default function AppShell({ me }: Props) {
  const { pathname } = useLocation()
  const sessionEnded = useSessionEnded()
  const main = useRef<HTMLElement>(null)
  const shownPath = useRef(pathname)
  const [announcement, setAnnouncement] = useState('')

  // A link inside the app loads no new page, so the browser neither moves
  // the focus nor reads the title out.
  useEffect(() => {
    if (shownPath.current === pathname) {
      return
    }
    shownPath.current = pathname
    main.current?.focus({ preventScroll: true })
    // After the effect of the page that sets its title.
    const timer = setTimeout(() => setAnnouncement(document.title), 100)
    return () => clearTimeout(timer)
  }, [pathname])

  return (
    <div className="shell">
      <a
        className="skip-link btn btn-primary"
        href="#main"
        onClick={(event) => {
          event.preventDefault()
          main.current?.focus()
        }}
      >
        Skip to the content
      </a>
      <Sidebar me={me} />
      <main ref={main} id="main" className="shell-content" tabIndex={-1}>
        <Outlet />
      </main>
      <div className="visually-hidden" aria-live="polite">
        {announcement}
      </div>
      <Notice />
      <UnsavedGuard />
      <ScrollRestoration />
      {sessionEnded && (
        <SessionEndedDialog onClose={() => setSessionEnded(false)} />
      )}
    </div>
  )
}
