import type { ReactNode } from 'react'
import BackLink from './BackLink.tsx'
import './PageHeader.css'

type Props = {
  /** The page above this one. */
  back: { to: string; label: string }
  title: string
  /** What stands beside the title. */
  children?: ReactNode
  description?: string
}

export default function PageHeader({
  back,
  title,
  children,
  description,
}: Props) {
  return (
    <header className="page-header">
      <BackLink to={back.to}>{back.label}</BackLink>
      <div className="page-header-title">
        <h1>{title}</h1>
        {children}
      </div>
      {description && <p className="page-header-description">{description}</p>}
    </header>
  )
}
