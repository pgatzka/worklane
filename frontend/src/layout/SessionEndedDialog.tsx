import { signInAddress } from '../api/session.ts'
import Dialog from '../shared/Dialog.tsx'

type Props = { onClose: () => void }

/** Keeps the page, so that the user can still copy what is not saved. */
export default function SessionEndedDialog({ onClose }: Props) {
  return (
    <Dialog title="Your session has ended" onClose={onClose}>
      <p className="muted">
        Sign in again to continue. Text that is not saved yet will be lost; to
        copy it first, close this message.
      </p>
      <div className="actions">
        <button type="button" className="btn btn-secondary" onClick={onClose}>
          Close
        </button>
        <a className="btn btn-primary" href={signInAddress()}>
          Sign in
        </a>
      </div>
    </Dialog>
  )
}
