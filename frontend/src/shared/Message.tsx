import type { ReactNode } from 'react'
import { usePageTitle } from './usePageTitle.ts'

type Props = {
  title: string
  children: ReactNode
}

/** A page that only says something, in the middle of the space it has. */
export default function Message({ title, children }: Props) {
  usePageTitle(title)
  return (
    <div className="page page-narrow page-message">
      <h1>{title}</h1>
      {children}
    </div>
  )
}
