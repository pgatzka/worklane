import { useId } from 'react'
import type { TaskDetails } from '../api/types.ts'
import './TaskDescription.css'

type Props = {
  details: TaskDetails
  onEdit: () => void
}

export default function TaskDescription({ details, onEdit }: Props) {
  const headingId = useId()
  return (
    <section className="page-section" aria-labelledby={headingId}>
      <h2 id={headingId} className="task-description-heading">
        Description
      </h2>
      {details.description ? (
        <p className="card task-description">{details.description}</p>
      ) : (
        <div className="empty">
          <p>This task has no description yet.</p>
          <button type="button" className="btn btn-secondary" onClick={onEdit}>
            Add a description
          </button>
        </div>
      )}
    </section>
  )
}
