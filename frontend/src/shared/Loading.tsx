import './Loading.css'

type Props = {
  /** What is being loaded, such as "the projects". */
  what: string
}

/** Holds the place of a few rows. */
export default function Loading({ what }: Props) {
  return (
    <div className="loading" role="status">
      <span className="visually-hidden">Loading {what}…</span>
      <div className="skeleton loading-row" />
      <div className="skeleton loading-row" />
      <div className="skeleton loading-row" />
    </div>
  )
}
