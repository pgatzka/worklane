import { Link } from 'react-router'
import Message from '../shared/Message.tsx'

export default function NotFoundPage() {
  return (
    <Message title="Page not found">
      <p className="muted">There is no page at this address.</p>
      <Link className="btn btn-primary" to="/">
        Go to the start page
      </Link>
    </Message>
  )
}
