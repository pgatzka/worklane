import type { User } from './api.ts'
import ChangePasswordForm from './ChangePasswordForm.tsx'
import './auth.css'

type Props = {
  onChanged: (user: User) => void
}

/** Full page: the account cannot do anything else until this is done. */
export default function InitialPasswordPage({
  user,
  onChanged,
  onSignOut,
}: Props & { user: User; onSignOut: () => void }) {
  return (
    <main className="auth-page">
      <section
        className="card card-raised auth-card"
        aria-labelledby="initial-password-heading"
      >
        <header className="auth-header">
          <p className="auth-brand mono">worklane</p>
          <h1 id="initial-password-heading">Choose your password</h1>
          <p className="muted">
            You signed in as <strong>{user.username}</strong> with the initial
            password you were given. Replace it with one only you know to
            continue.
          </p>
        </header>
        <ChangePasswordForm
          onChanged={onChanged}
          secondaryAction={
            <button type="button" className="btn btn-ghost" onClick={onSignOut}>
              Sign out
            </button>
          }
        />
      </section>
    </main>
  )
}
