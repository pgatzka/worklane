import ErrorAlert from './ErrorAlert.tsx'

type Props = {
  /** What could not be loaded, such as "the projects". */
  what: string
  error: unknown
  onRetry: () => void
}

export default function LoadFailed({ what, error, onRetry }: Props) {
  return (
    <ErrorAlert title={`Could not load ${what}`} error={error}>
      <button type="button" className="btn btn-secondary" onClick={onRetry}>
        Try again
      </button>
    </ErrorAlert>
  )
}
