import { LogOut } from 'lucide-react'
import { useRef } from 'react'
import { csrfToken } from '../api/csrf.ts'

/**
 * A form and not a request, because the browser itself goes to Keycloak to
 * end the session there as well.
 */
export default function SignOutButton() {
  const token = useRef<HTMLInputElement>(null)
  return (
    <form
      method="post"
      action="/sign-out"
      onSubmit={() => {
        token.current!.value = csrfToken()
      }}
    >
      <input ref={token} type="hidden" name="_csrf" />
      <button
        type="submit"
        className="btn btn-ghost btn-icon"
        aria-label="Sign out"
        title="Sign out"
      >
        <LogOut aria-hidden="true" />
      </button>
    </form>
  )
}
