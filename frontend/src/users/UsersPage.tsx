import { useEffect, useId, useRef, useState } from 'react'
import type { SubmitEvent } from 'react'
import { ApiError } from '../api/http.ts'
import type { Role, User } from '../auth/api.ts'
import {
  createUser,
  listUsers,
  resetPassword,
  setUserActive,
  USERNAME_MAX_LENGTH,
  USERNAME_PATTERN,
} from './api.ts'
import type { CreatedUser } from './api.ts'
import './UsersPage.css'

const roles: { value: Role; label: string; hint: string }[] = [
  { value: 'user', label: 'User', hint: 'Can work with the tasks.' },
  {
    value: 'admin',
    label: 'Admin',
    hint: 'Full access, including creating accounts.',
  },
]

const dateFormat = new Intl.DateTimeFormat(undefined, { dateStyle: 'medium' })

function CreateUserForm({
  onCreated,
}: {
  onCreated: (created: CreatedUser) => void
}) {
  const [username, setUsername] = useState('')
  const [role, setRole] = useState<Role>('user')
  const [usernameError, setUsernameError] = useState<string | null>(null)
  const [saving, setSaving] = useState(false)
  const [failed, setFailed] = useState(false)
  const usernameInput = useRef<HTMLInputElement>(null)
  const id = useId()

  function rejectUsername(message: string) {
    setUsernameError(message)
    usernameInput.current?.focus()
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()

    const name = username.trim().toLowerCase()
    if (!USERNAME_PATTERN.test(name)) {
      rejectUsername(
        'Use 3 to 50 lowercase letters, digits, dots, hyphens or underscores.',
      )
      return
    }

    setSaving(true)
    setFailed(false)
    try {
      onCreated(await createUser(name, role))
      setUsername('')
      setRole('user')
    } catch (error) {
      if (error instanceof ApiError && error.code === 'username_taken') {
        rejectUsername(`There already is an account named ${name}.`)
      } else {
        setFailed(true)
      }
    } finally {
      setSaving(false)
    }
  }

  return (
    <form
      className="card card-raised users-form"
      aria-label="Create an account"
      noValidate
      onSubmit={handleSubmit}
    >
      {/* The error is outside the label, so that it is the description
          of the input and not part of its name. */}
      <div className="field">
        <label className="field-label" htmlFor={`${id}-username`}>
          Username
        </label>
        <input
          ref={usernameInput}
          id={`${id}-username`}
          className="input"
          placeholder="for example ada.lovelace"
          autoComplete="off"
          autoCapitalize="none"
          spellCheck={false}
          maxLength={USERNAME_MAX_LENGTH}
          value={username}
          aria-invalid={usernameError !== null}
          aria-describedby={usernameError ? `${id}-error` : undefined}
          onChange={(event) => {
            setUsername(event.target.value)
            setUsernameError(null)
          }}
        />
        {usernameError && (
          <span id={`${id}-error`} className="field-error">
            {usernameError}
          </span>
        )}
      </div>

      <div className="field">
        <span className="field-label" id={`${id}-role`}>
          Role
        </span>
        <div className="users-role">
          <div
            className="segmented"
            role="group"
            aria-labelledby={`${id}-role`}
          >
            {roles.map(({ value, label }) => (
              <button
                key={value}
                type="button"
                aria-pressed={role === value}
                onClick={() => setRole(value)}
              >
                {label}
              </button>
            ))}
          </div>
          <span className="field-hint">
            {roles.find(({ value }) => value === role)?.hint}
          </span>
        </div>
      </div>

      {failed && (
        <div className="alert alert-danger" role="alert">
          <span className="alert-title">Could not create the account</span>
          <span>Nothing was created. Check your connection and try again.</span>
        </div>
      )}

      <div className="users-form-actions">
        <span className="field-hint">
          The account gets a generated password, which you will see once.
        </span>
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Creating…' : 'Create account'}
        </button>
      </div>
    </form>
  )
}

function InitialPassword({
  created,
  reason,
  onDismiss,
}: {
  created: CreatedUser
  reason: 'created' | 'reset'
  onDismiss: () => void
}) {
  const [copied, setCopied] = useState(false)

  async function copy() {
    try {
      await navigator.clipboard.writeText(created.initialPassword)
      setCopied(true)
    } catch {
      // No clipboard access; the password is on screen to copy by hand.
    }
  }

  return (
    <div className="alert alert-success" role="status">
      <span className="alert-title">
        {reason === 'created'
          ? `Account ${created.user.username} created`
          : `Password of ${created.user.username} reset`}
      </span>
      <span>
        Give {created.user.username} this initial password. It is shown only
        now, and they must replace it when they next sign in.
        {reason === 'reset' &&
          ' Their old password no longer works and they were signed out.'}
      </span>
      <div className="users-password">
        <code aria-label="Initial password">{created.initialPassword}</code>
        <button type="button" className="btn btn-secondary" onClick={copy}>
          {copied ? 'Copied' : 'Copy'}
        </button>
        <button type="button" className="btn btn-ghost" onClick={onDismiss}>
          Done
        </button>
      </div>
    </div>
  )
}

function UserTableSkeleton() {
  return (
    <div
      className="card users-skeleton"
      role="status"
      aria-label="Loading accounts"
    >
      {[0, 1, 2].map((row) => (
        <span key={row} className="skeleton" />
      ))}
    </div>
  )
}

export default function UsersPage({ currentUser }: { currentUser: User }) {
  const [users, setUsers] = useState<User[]>([])
  const [load, setLoad] = useState<'loading' | 'failed' | 'ready'>('loading')
  const [attempt, setAttempt] = useState(0)
  const [shown, setShown] = useState<
    (CreatedUser & { reason: 'created' | 'reset' }) | null
  >(null)
  // The account a reset or (de)activation is running for.
  const [pendingId, setPendingId] = useState<string | null>(null)
  const [actionFailed, setActionFailed] = useState<string | null>(null)

  useEffect(() => {
    let ignore = false
    listUsers().then(
      (loaded) => {
        if (!ignore) {
          setUsers(loaded)
          setLoad('ready')
        }
      },
      () => {
        if (!ignore) {
          setLoad('failed')
        }
      },
    )
    return () => {
      ignore = true
    }
  }, [attempt])

  function retry() {
    setLoad('loading')
    setAttempt((count) => count + 1)
  }

  function replaceUser(updated: User) {
    setUsers((current) =>
      current.map((user) => (user.id === updated.id ? updated : user)),
    )
  }

  async function runAction(
    user: User,
    failure: string,
    action: () => Promise<void>,
  ) {
    setPendingId(user.id)
    setActionFailed(null)
    try {
      await action()
    } catch {
      setActionFailed(failure)
    } finally {
      setPendingId(null)
    }
  }

  function handleReset(user: User) {
    // The old password is gone for good, so ask first.
    const confirmed = window.confirm(
      `Reset the password of ${user.username}? Their current password ` +
        'stops working and they are signed out.',
    )
    if (!confirmed) {
      return
    }
    void runAction(
      user,
      `Could not reset the password of ${user.username}. It is unchanged.`,
      async () => {
        const result = await resetPassword(user.id)
        replaceUser(result.user)
        setShown({ ...result, reason: 'reset' })
      },
    )
  }

  function handleSetActive(user: User, active: boolean) {
    void runAction(
      user,
      `Could not ${active ? 'activate' : 'deactivate'} ${user.username}. Nothing was changed.`,
      async () => replaceUser(await setUserActive(user.id, active)),
    )
  }

  function handleCreated(result: CreatedUser) {
    setShown({ ...result, reason: 'created' })
    setUsers((current) =>
      [...current, result.user].sort((a, b) =>
        a.username.localeCompare(b.username),
      ),
    )
  }

  return (
    <main className="page">
      <h1>Users</h1>

      <div className="page-split">
        <div className="page-split-side">
          <CreateUserForm onCreated={handleCreated} />

          {shown && (
            <InitialPassword
              // A new password gets a fresh "Copy" button.
              key={shown.initialPassword}
              created={shown}
              reason={shown.reason}
              onDismiss={() => setShown(null)}
            />
          )}
        </div>

        <section className="page-section" aria-labelledby="users-heading">
          <div className="page-section-header">
            <h2 id="users-heading">All accounts</h2>
            {load === 'ready' && <span className="muted">{users.length}</span>}
          </div>

          {load === 'loading' && <UserTableSkeleton />}

          {load === 'failed' && (
            <div className="alert alert-danger" role="alert">
              <span className="alert-title">Could not load the accounts</span>
              <span>The server did not answer. No account was changed.</span>
              <button
                type="button"
                className="btn btn-secondary users-alert-action"
                onClick={retry}
              >
                Try again
              </button>
            </div>
          )}

          {actionFailed && (
            <div className="alert alert-danger" role="alert">
              <span className="alert-title">{actionFailed}</span>
              <span>Check your connection and try again.</span>
            </div>
          )}

          {load !== 'loading' && users.length > 0 && (
            <div className="card users-table table-wrap">
              <table className="table">
                <thead>
                  <tr>
                    <th>Username</th>
                    <th>Role</th>
                    <th>Status</th>
                    <th className="num">Created</th>
                    <th>
                      <span className="visually-hidden">Actions</span>
                    </th>
                  </tr>
                </thead>
                <tbody>
                  {users.map((user) => (
                    <tr key={user.id}>
                      <td
                        className={
                          user.active ? 'users-name' : 'users-name muted'
                        }
                      >
                        {user.username}
                        {user.id === currentUser.id && (
                          <span className="muted"> (you)</span>
                        )}
                      </td>
                      <td>
                        <span
                          className={
                            user.role === 'admin'
                              ? 'badge badge-primary'
                              : 'badge'
                          }
                        >
                          {user.role === 'admin' ? 'Admin' : 'User'}
                        </span>
                      </td>
                      <td>
                        {!user.active ? (
                          <span className="badge badge-danger">
                            Deactivated
                          </span>
                        ) : user.mustChangePassword ? (
                          <span className="badge badge-warning">
                            Initial password
                          </span>
                        ) : (
                          <span className="badge badge-success">Active</span>
                        )}
                      </td>
                      <td className="num muted">
                        {dateFormat.format(new Date(user.createdAt))}
                      </td>
                      <td className="users-actions">
                        {/* Admins manage the other accounts here; their own
                          password is changed on the Profile page. */}
                        {user.id !== currentUser.id && (
                          <>
                            <button
                              type="button"
                              className="btn btn-ghost"
                              disabled={pendingId === user.id}
                              aria-label={`Reset password of ${user.username}`}
                              onClick={() => handleReset(user)}
                            >
                              Reset password
                            </button>
                            <button
                              type="button"
                              className="btn btn-ghost"
                              disabled={pendingId === user.id}
                              aria-label={`${user.active ? 'Deactivate' : 'Activate'} ${user.username}`}
                              onClick={() =>
                                handleSetActive(user, !user.active)
                              }
                            >
                              {user.active ? 'Deactivate' : 'Activate'}
                            </button>
                          </>
                        )}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </section>
      </div>
    </main>
  )
}
