import { useId, useRef, useState } from 'react'
import type { ReactNode, SubmitEvent } from 'react'
import { ApiError } from '../api/http.ts'
import {
  changePassword,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
} from './api.ts'
import type { User } from './api.ts'
import './auth.css'

type Field = 'current' | 'next' | 'repeat'

type Props = {
  /** Shown beside the submit button, for example a way out. */
  secondaryAction?: ReactNode
  onChanged: (user: User) => void
}

export default function ChangePasswordForm({
  secondaryAction,
  onChanged,
}: Props) {
  const [values, setValues] = useState({ current: '', next: '', repeat: '' })
  const [errors, setErrors] = useState<Partial<Record<Field, string>>>({})
  const [failed, setFailed] = useState(false)
  const [saving, setSaving] = useState(false)
  const inputs = {
    current: useRef<HTMLInputElement>(null),
    next: useRef<HTMLInputElement>(null),
    repeat: useRef<HTMLInputElement>(null),
  }
  const id = useId()

  function showErrors(found: Partial<Record<Field, string>>) {
    setErrors(found)
    const first = (['current', 'next', 'repeat'] as const).find(
      (field) => found[field],
    )
    if (first) {
      inputs[first].current?.focus()
    }
  }

  function validate() {
    const found: Partial<Record<Field, string>> = {}
    if (values.current === '') {
      found.current = 'Enter your current password.'
    }
    if (values.next.length < PASSWORD_MIN_LENGTH) {
      found.next = `Use at least ${PASSWORD_MIN_LENGTH} characters.`
    } else if (values.next === values.current) {
      found.next = 'Choose a password that differs from the current one.'
    }
    if (values.repeat !== values.next) {
      found.repeat = 'The two new passwords do not match.'
    }
    return found
  }

  async function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()

    const found = validate()
    if (Object.keys(found).length > 0) {
      showErrors(found)
      return
    }

    setSaving(true)
    setFailed(false)
    try {
      const user = await changePassword(values.current, values.next)
      setValues({ current: '', next: '', repeat: '' })
      onChanged(user)
    } catch (error) {
      if (error instanceof ApiError && error.code === 'wrong_password') {
        showErrors({ current: 'This is not your current password.' })
      } else {
        setFailed(true)
      }
    } finally {
      setSaving(false)
    }
  }

  function field(
    name: Field,
    label: string,
    autoComplete: string,
    hint?: string,
  ) {
    const error = errors[name]
    const describedBy = error ? `${id}-${name}-error` : undefined
    return (
      // The hint and the error are outside the label, so that they are
      // the description of the input and not part of its name.
      <div className="field">
        <label className="field-label" htmlFor={`${id}-${name}`}>
          {label}
        </label>
        <input
          ref={inputs[name]}
          id={`${id}-${name}`}
          className="input"
          type="password"
          autoComplete={autoComplete}
          maxLength={PASSWORD_MAX_LENGTH}
          value={values[name]}
          aria-invalid={Boolean(error)}
          aria-describedby={describedBy}
          onChange={(event) => {
            setValues({ ...values, [name]: event.target.value })
            setErrors({ ...errors, [name]: undefined })
          }}
        />
        {error ? (
          <span id={describedBy} className="field-error">
            {error}
          </span>
        ) : (
          hint && <span className="field-hint">{hint}</span>
        )}
      </div>
    )
  }

  return (
    <form className="auth-form" noValidate onSubmit={handleSubmit}>
      {field('current', 'Current password', 'current-password')}
      {field(
        'next',
        'New password',
        'new-password',
        `At least ${PASSWORD_MIN_LENGTH} characters.`,
      )}
      {field('repeat', 'Repeat new password', 'new-password')}

      {failed && (
        <div className="alert alert-danger" role="alert">
          <span className="alert-title">Could not change the password</span>
          <span>Your current password still works. Try again.</span>
        </div>
      )}

      <div className="auth-actions">
        {secondaryAction}
        <button type="submit" className="btn btn-primary" disabled={saving}>
          {saving ? 'Saving…' : 'Change password'}
        </button>
      </div>
    </form>
  )
}
