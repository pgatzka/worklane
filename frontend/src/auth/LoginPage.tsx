import { useRef, useState } from 'react'
import type { SubmitEvent } from 'react'
import { ApiError } from '../api/http.ts'
import ThemeToggle from '../theme/ThemeToggle.tsx'
import { PASSWORD_MAX_LENGTH, signIn } from './api.ts'
import type { User } from './api.ts'
import './auth.css'

type Problem = 'incomplete' | 'rejected' | 'deactivated' | 'failed'

const problemText: Record<Problem, [title: string, detail: string]> = {
  incomplete: ['Enter your username and password', 'Both are needed.'],
  rejected: [
    'Wrong username or password',
    'Check both and try again. An admin can look up your username.',
  ],
  deactivated: [
    'This account is deactivated',
    'Ask an admin to activate it again.',
  ],
  failed: [
    'Could not sign in',
    'The server did not answer. Check your connection and try again.',
  ],
}

export default function LoginPage({
  onSignedIn,
}: {
  onSignedIn: (user: User) => void
}) {
  const [username, setUsername] = useState('')
  const [password, setPassword] = useState('')
  const [problem, setProblem] = useState<Problem | null>(null)
  const [busy, setBusy] = useState(false)
  const usernameInput = useRef<HTMLInputElement>(null)
  const passwordInput = useRef<HTMLInputElement>(null)

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()

    if (username.trim() === '' || password === '') {
      setProblem('incomplete')
      ;(username.trim() === '' ? usernameInput : passwordInput).current?.focus()
      return
    }

    setBusy(true)
    setProblem(null)
    try {
      onSignedIn(await signIn(username, password))
    } catch (error) {
      const rejected = error instanceof ApiError && error.status === 401
      const deactivated =
        error instanceof ApiError && error.code === 'account_deactivated'
      setProblem(rejected ? 'rejected' : deactivated ? 'deactivated' : 'failed')
      setBusy(false)
      if (rejected) {
        setPassword('')
        passwordInput.current?.focus()
      }
    }
  }

  return (
    <main className="auth-page">
      <form
        className="card card-raised auth-card"
        aria-labelledby="login-heading"
        noValidate
        onSubmit={handleSubmit}
      >
        <header className="auth-header">
          <p className="auth-brand mono">worklane</p>
          <h1 id="login-heading">Sign in</h1>
        </header>

        {problem && (
          <div className="alert alert-danger" role="alert">
            <span className="alert-title">{problemText[problem][0]}</span>
            <span>{problemText[problem][1]}</span>
          </div>
        )}

        <label className="field">
          <span className="field-label">Username</span>
          <input
            ref={usernameInput}
            className="input"
            autoComplete="username"
            autoCapitalize="none"
            spellCheck={false}
            autoFocus
            value={username}
            onChange={(event) => setUsername(event.target.value)}
          />
        </label>
        <label className="field">
          <span className="field-label">Password</span>
          <input
            ref={passwordInput}
            className="input"
            type="password"
            autoComplete="current-password"
            maxLength={PASSWORD_MAX_LENGTH}
            value={password}
            onChange={(event) => setPassword(event.target.value)}
          />
        </label>

        <button type="submit" className="btn btn-primary" disabled={busy}>
          {busy ? 'Signing in…' : 'Sign in'}
        </button>
      </form>
      <ThemeToggle />
    </main>
  )
}
