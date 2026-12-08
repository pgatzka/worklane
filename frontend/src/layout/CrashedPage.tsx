import Message from '../shared/Message.tsx'

/** Shown by the router when a page throws while it renders. */
export default function CrashedPage() {
  return (
    <Message title="This page has stopped working">
      <p className="muted">
        What you saved is safe. Reload the page to continue.
      </p>
      <button
        type="button"
        className="btn btn-primary"
        onClick={() => window.location.reload()}
      >
        Reload
      </button>
    </Message>
  )
}
