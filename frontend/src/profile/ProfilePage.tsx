import { useRef, useState } from 'react'
import { changeAvatar } from '../auth/api.ts'
import type { User } from '../auth/api.ts'
import ChangePasswordForm from '../auth/ChangePasswordForm.tsx'
import Avatar, { AvatarGlyph } from './Avatar.tsx'
import {
  AVATAR_COLOR_LABELS,
  AVATAR_COLORS,
  AVATAR_ICON_LABELS,
  AVATAR_ICONS,
} from './avatar.ts'
import type { AvatarChoice } from './avatar.ts'
import './ProfilePage.css'

type Props = {
  user: User
  onChanged: (user: User) => void
}

function AvatarPicker({ user, onChanged }: Props) {
  // What was clicked and is not saved yet; it is shown at once.
  const [pending, setPending] = useState<AvatarChoice | null>(null)
  const [failed, setFailed] = useState(false)
  const lastRequest = useRef(0)

  const shown: AvatarChoice = pending ?? user

  async function choose(change: Partial<AvatarChoice>) {
    const next: AvatarChoice = {
      avatarIcon: change.avatarIcon ?? shown.avatarIcon,
      avatarColor: change.avatarColor ?? shown.avatarColor,
    }
    const current = ++lastRequest.current
    setPending(next)
    setFailed(false)
    try {
      const saved = await changeAvatar(next)
      // A later click has replaced this one; its answer is the one to show.
      if (current === lastRequest.current) {
        onChanged(saved)
      }
    } catch {
      if (current === lastRequest.current) {
        setFailed(true)
      }
    } finally {
      if (current === lastRequest.current) {
        setPending(null)
      }
    }
  }

  return (
    <div className="avatar-picker">
      <div className="avatar-picker-preview">
        <Avatar icon={shown.avatarIcon} color={shown.avatarColor} size="lg" />
        <div>
          <p className="avatar-picker-name">{user.username}</p>
          <p className="muted">This is how you appear in worklane.</p>
        </div>
      </div>

      <fieldset className="avatar-options">
        <legend className="field-label">Icon</legend>
        <div className="avatar-option-list">
          {AVATAR_ICONS.map((icon) => (
            <label
              key={icon}
              className="avatar-option"
              title={AVATAR_ICON_LABELS[icon]}
            >
              <input
                type="radio"
                name="avatar-icon"
                aria-label={AVATAR_ICON_LABELS[icon]}
                checked={shown.avatarIcon === icon}
                onChange={() => void choose({ avatarIcon: icon })}
              />
              <AvatarGlyph icon={icon} />
            </label>
          ))}
        </div>
      </fieldset>

      <fieldset className="avatar-options">
        <legend className="field-label">Color</legend>
        <div className="avatar-option-list">
          {AVATAR_COLORS.map((color) => (
            <label
              key={color}
              className="avatar-swatch"
              data-color={color}
              title={AVATAR_COLOR_LABELS[color]}
            >
              <input
                type="radio"
                name="avatar-color"
                aria-label={AVATAR_COLOR_LABELS[color]}
                checked={shown.avatarColor === color}
                onChange={() => void choose({ avatarColor: color })}
              />
            </label>
          ))}
        </div>
      </fieldset>

      {failed && (
        <div className="alert alert-danger" role="alert">
          <span className="alert-title">Could not save your icon</span>
          <span>Your previous icon is still in use. Try again.</span>
        </div>
      )}
    </div>
  )
}

/** Where an account changes what belongs to itself. */
export default function ProfilePage({ user, onChanged }: Props) {
  const [passwordChanged, setPasswordChanged] = useState(false)

  return (
    <main className="page page-narrow">
      <h1>Profile</h1>

      <section className="page-section" aria-labelledby="profile-icon">
        <h2 id="profile-icon">Icon</h2>
        <div className="card card-raised">
          <AvatarPicker user={user} onChanged={onChanged} />
        </div>
      </section>

      <section className="page-section" aria-labelledby="profile-password">
        <h2 id="profile-password">Password</h2>
        {passwordChanged && (
          <div className="alert alert-success" role="status">
            <span className="alert-title">Password changed</span>
            <span>Your other devices were signed out.</span>
          </div>
        )}
        <div className="card card-raised">
          <ChangePasswordForm
            onChanged={(changed) => {
              setPasswordChanged(true)
              onChanged(changed)
            }}
          />
        </div>
      </section>
    </main>
  )
}
