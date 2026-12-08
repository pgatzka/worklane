import { useEffect } from 'react'
import { hasCode } from '../api/errors.ts'
import { signInAddress } from '../api/session.ts'
import { useMe } from '../profile/useMe.ts'
import LoadFailed from '../shared/LoadFailed.tsx'
import AppShell from './AppShell.tsx'
import './SignedIn.css'

/** Shows the app to a signed-in account and sends everyone else to sign in. */
export default function SignedIn() {
  const { data: me, error, refetch } = useMe()
  const signedOut = !me && hasCode(error, 'not_signed_in')

  useEffect(() => {
    if (signedOut) {
      window.location.replace(signInAddress())
    }
  }, [signedOut])

  if (me) {
    return <AppShell me={me} />
  }
  return (
    <main className="signed-in-wait">
      {error && !signedOut ? (
        <LoadFailed
          what="your account"
          error={error}
          onRetry={() => void refetch()}
        />
      ) : (
        <p className="muted" role="status">
          Checking your session…
        </p>
      )}
    </main>
  )
}
