import { ChevronLeft } from 'lucide-react'
import type { ReactNode } from 'react'
import { Link } from 'react-router'
import './BackLink.css'

type Props = {
  to: string
  children: ReactNode
}

/** Leads to the page above this one. */
export default function BackLink({ to, children }: Props) {
  return (
    <Link className="back-link" to={to}>
      <ChevronLeft aria-hidden="true" />
      {children}
    </Link>
  )
}
