import type { ReactNode } from 'react'

type Props = {
  /** The form is being sent; useChange ignores a second press. */
  pending: boolean
  /** Shown meanwhile, such as "Saving…". */
  pendingLabel: string
  children: ReactNode
}

/** Is not disabled while it waits, because that would take the focus away. */
export default function SubmitButton({
  pending,
  pendingLabel,
  children,
}: Props) {
  return (
    <button type="submit" className="btn btn-primary" aria-disabled={pending}>
      {pending ? pendingLabel : children}
    </button>
  )
}
