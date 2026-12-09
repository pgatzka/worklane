import { useId } from 'react'
import type { ReactNode } from 'react'

type Props = {
  title: string
  /** How many entries the section has; nothing is shown for none. */
  count?: number
  children: ReactNode
}

/** A part of a page under its own heading. */
export default function Section({ title, count = 0, children }: Props) {
  const headingId = useId()
  return (
    <section className="page-section" aria-labelledby={headingId}>
      <div className="page-section-header">
        <h2 id={headingId}>{title}</h2>
        {count > 0 && <span className="muted">{count}</span>}
      </div>
      {children}
    </section>
  )
}
