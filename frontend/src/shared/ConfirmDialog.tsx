import type { ReactNode } from 'react'
import Dialog from './Dialog.tsx'
import ErrorAlert from './ErrorAlert.tsx'

type Props = {
  title: string
  /** What happens, for the user to decide. */
  children: ReactNode
  /** The action, such as "Delete task". */
  confirmLabel: string
  cancelLabel?: string
  /** The action is running; nothing can be pressed. */
  pending?: boolean
  /** Why the action failed; the dialog stays open and shows it. */
  error?: unknown
  onConfirm: () => void
  onCancel: () => void
}

/** Asks before something is lost. */
export default function ConfirmDialog({
  title,
  children,
  confirmLabel,
  cancelLabel = 'Cancel',
  pending = false,
  error,
  onConfirm,
  onCancel,
}: Props) {
  return (
    <Dialog title={title} onClose={() => !pending && onCancel()}>
      <div className="muted">{children}</div>
      <ErrorAlert title="That did not work" error={error} />
      <div className="actions">
        <button
          type="button"
          className="btn btn-secondary"
          disabled={pending}
          onClick={onCancel}
        >
          {cancelLabel}
        </button>
        <button
          type="button"
          className="btn btn-danger"
          disabled={pending}
          onClick={onConfirm}
        >
          {confirmLabel}
        </button>
      </div>
    </Dialog>
  )
}
