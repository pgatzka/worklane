import { usePageTitle } from '../shared/usePageTitle.ts'

/** Where an account changes what belongs to itself. */
export default function ProfilePage() {
  usePageTitle('Profile')
  return (
    <div className="page page-narrow">
      <h1>Profile</h1>
    </div>
  )
}
