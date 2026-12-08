import { ExternalLink } from 'lucide-react'
import { usePageTitle } from '../shared/usePageTitle.ts'
import AvatarPicker from './AvatarPicker.tsx'
import './ProfilePage.css'
import { useMe } from './useMe.ts'

/** Where an account changes what belongs to itself. */
export default function ProfilePage() {
  usePageTitle('Profile')
  const { data: me } = useMe()
  // The shell shows a page only once the account is known.
  if (!me) {
    return null
  }
  return (
    <div className="page page-narrow">
      <h1>Profile</h1>

      <section className="page-section" aria-label="Icon">
        <div className="card card-raised">
          <AvatarPicker me={me} />
        </div>
      </section>

      <section className="page-section" aria-labelledby="profile-account">
        <h2 id="profile-account">Account</h2>
        <div className="card card-raised profile-account">
          <p className="muted">
            Your password and your personal data are managed in Keycloak, which
            opens in a new tab.
          </p>
          <a
            className="btn btn-secondary"
            href={me.accountConsole}
            target="_blank"
            rel="noreferrer"
          >
            Password and personal data
            <ExternalLink aria-hidden="true" />
          </a>
          {me.adminConsole && (
            <a
              className="btn btn-secondary"
              href={me.adminConsole}
              target="_blank"
              rel="noreferrer"
            >
              Manage all accounts
              <ExternalLink aria-hidden="true" />
            </a>
          )}
        </div>
      </section>
    </div>
  )
}
