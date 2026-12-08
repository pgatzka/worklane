import type { ReactNode } from 'react'
import { errorText } from '../api/errors.ts'

type Props = {
  /** What did not work, such as "Could not save the task". */
  title: string
  /** Nothing is shown without one. */
  error: unknown
  children?: ReactNode
}

export default function ErrorAlert({ title, error, children }: Props) {
  if (!error) {
    return null
  }
  return (
    <div className="alert alert-danger" role="alert">
      <span className="alert-title">{title}</span>
      <span>{errorText(error)}</span>
      {children}
    </div>
  )
}
