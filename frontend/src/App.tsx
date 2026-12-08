import { useEffect, useState, useSyncExternalStore } from 'react'
import { onSignedOut } from './api/http.ts'
import { getCurrentUser, signOut } from './auth/api.ts'
import type { User } from './auth/api.ts'
import InitialPasswordPage from './auth/InitialPasswordPage.tsx'
import LoginPage from './auth/LoginPage.tsx'
import AppShell from './layout/AppShell.tsx'
import type { Page } from './layout/AppShell.tsx'
import ProfilePage from './profile/ProfilePage.tsx'
import ProjectPage from './projects/ProjectPage.tsx'
import ProjectSettingsPage from './projects/ProjectSettingsPage.tsx'
import ProjectsPage from './projects/ProjectsPage.tsx'
import { useProjects } from './projects/useProjects.ts'
import TaskPage from './tasks/TaskPage.tsx'
import TasksPage from './tasks/TasksPage.tsx'
import ThemePreview from './ThemePreview.tsx'
import UsersPage from './users/UsersPage.tsx'
import WorkflowPage from './workflows/WorkflowPage.tsx'

function subscribeToHash(notify: () => void) {
  window.addEventListener('hashchange', notify)
  return () => window.removeEventListener('hashchange', notify)
}

function useHash() {
  return useSyncExternalStore(subscribeToHash, () => window.location.hash)
}

const PROJECT_HASH = '#projects/'

type WorkspaceProps = {
  user: User
  hash: string
  signOutFailed: boolean
  onSignOut: () => void
  onUserChanged: (user: User) => void
}

/** The pages of a signed-in account, inside the shell. */
function Workspace({
  user,
  hash,
  signOutFailed,
  onSignOut,
  onUserChanged,
}: WorkspaceProps) {
  const {
    projects,
    load,
    favoriteFailed,
    retry,
    add,
    replace,
    toggleFavorite,
  } = useProjects()

  let page: Page = 'tasks'
  if (hash === '#users' && user.role === 'admin') {
    page = 'users'
  } else if (hash === '#profile') {
    page = 'profile'
  } else if (hash === '#projects') {
    page = 'projects'
  } else if (hash.startsWith(PROJECT_HASH)) {
    page = 'project'
  }
  // #projects/<id> is the project, #projects/<id>/tasks/<taskId> one of its
  // tasks, #projects/<id>/settings its settings, and
  // #projects/<id>/settings/workflows/<typeId> the workflow of one of its
  // task types.
  const [openProjectId, projectView, viewPart, workflowTypeId] =
    page === 'project' ? hash.slice(PROJECT_HASH.length).split('/') : []
  const showsWorkflow = projectView === 'settings' && viewPart === 'workflows'
  const showsTask = projectView === 'tasks' && viewPart !== undefined
  const openProject = projects.find((project) => project.id === openProjectId)
  const showsProjects =
    page === 'tasks' || page === 'projects' || page === 'project'

  return (
    <AppShell
      user={user}
      page={page}
      openProjectId={openProjectId}
      favorites={projects.filter((project) => project.favorite)}
      signOutFailed={signOutFailed}
      onSignOut={onSignOut}
    >
      {favoriteFailed && (
        <div className="alert alert-danger" role="alert">
          <span className="alert-title">Could not change the favorite</span>
          <span>It is as it was before. Try again.</span>
        </div>
      )}

      {showsProjects && load === 'loading' && (
        <main className="page" role="status">
          <span className="muted">Loading your projects…</span>
        </main>
      )}
      {showsProjects && load === 'failed' && (
        <main className="page">
          <div className="alert alert-danger" role="alert">
            <span className="alert-title">Could not load the projects</span>
            <span>The server did not answer. Your work is still saved.</span>
            <button
              type="button"
              className="btn btn-secondary auth-retry"
              onClick={retry}
            >
              Try again
            </button>
          </div>
        </main>
      )}

      {load === 'ready' && page === 'tasks' && (
        <TasksPage projects={projects} />
      )}
      {load === 'ready' && page === 'projects' && (
        <ProjectsPage
          projects={projects}
          onCreated={add}
          onToggleFavorite={toggleFavorite}
        />
      )}
      {load === 'ready' && page === 'project' && showsWorkflow && (
        <WorkflowPage
          // Another type starts with its own workflow.
          key={workflowTypeId}
          project={openProject}
          typeId={workflowTypeId}
        />
      )}
      {load === 'ready' &&
        page === 'project' &&
        projectView === 'settings' &&
        !showsWorkflow && (
          <ProjectSettingsPage project={openProject} onChanged={replace} />
        )}
      {load === 'ready' && page === 'project' && showsTask && (
        <TaskPage
          // Another task starts with its own fields.
          key={viewPart}
          project={openProject}
          taskId={viewPart}
        />
      )}
      {load === 'ready' &&
        page === 'project' &&
        projectView !== 'settings' &&
        !showsTask && (
          <ProjectPage
            project={openProject}
            projects={projects}
            onToggleFavorite={toggleFavorite}
          />
        )}
      {page === 'users' && <UsersPage currentUser={user} />}
      {page === 'profile' && (
        <ProfilePage user={user} onChanged={onUserChanged} />
      )}
    </AppShell>
  )
}

// undefined: not known yet. null: nobody is signed in.
type Session = User | null | undefined

function SignedInApp() {
  const hash = useHash()
  const [user, setUser] = useState<Session>(undefined)
  const [loadFailed, setLoadFailed] = useState(false)
  const [attempt, setAttempt] = useState(0)
  const [signOutFailed, setSignOutFailed] = useState(false)

  useEffect(() => {
    let ignore = false
    // When a session ends while the app is open, any request shows it.
    onSignedOut(() => setUser(null))
    getCurrentUser().then(
      (loaded) => {
        if (!ignore) {
          setUser(loaded)
        }
      },
      () => {
        if (!ignore) {
          setLoadFailed(true)
        }
      },
    )
    return () => {
      ignore = true
      onSignedOut(() => {})
    }
  }, [attempt])

  async function handleSignOut() {
    setSignOutFailed(false)
    try {
      await signOut()
      // The next account starts on the tasks, not where this one left.
      window.history.replaceState(null, '', window.location.pathname)
      setUser(null)
    } catch {
      setSignOutFailed(true)
    }
  }

  if (loadFailed) {
    return (
      <main className="auth-page">
        <div className="alert alert-danger" role="alert">
          <span className="alert-title">Could not reach the server</span>
          <span>Check your connection and try again.</span>
          <button
            type="button"
            className="btn btn-secondary auth-retry"
            onClick={() => {
              setLoadFailed(false)
              setAttempt((count) => count + 1)
            }}
          >
            Try again
          </button>
        </div>
      </main>
    )
  }

  if (user === undefined) {
    return (
      <main className="auth-page" role="status">
        <span className="muted">Checking your session…</span>
      </main>
    )
  }

  if (user === null) {
    return <LoginPage onSignedIn={setUser} />
  }

  if (user.mustChangePassword) {
    return (
      <InitialPasswordPage
        user={user}
        onChanged={setUser}
        onSignOut={handleSignOut}
      />
    )
  }

  return (
    <Workspace
      // Another account starts with its own projects and favorites.
      key={user.id}
      user={user}
      hash={hash}
      signOutFailed={signOutFailed}
      onSignOut={handleSignOut}
      onUserChanged={setUser}
    />
  )
}

function App() {
  const hash = useHash()

  // The theme preview has no navigation entry; open it with #theme-preview.
  if (hash === '#theme-preview') {
    return <ThemePreview />
  }

  return <SignedInApp />
}

export default App
