import { Link, Outlet, useParams } from 'react-router'
import LoadFailed from '../shared/LoadFailed.tsx'
import Loading from '../shared/Loading.tsx'
import Message from '../shared/Message.tsx'
import { useProjects } from './useProjects.ts'

/** Finds the project of the address for every page below it. */
export default function ProjectRoute() {
  const { projectKey } = useParams()
  const { data: projects, error, isFetching, refetch } = useProjects()
  const project = projects?.find(({ key }) => key === projectKey)

  if (project) {
    // The key starts over with the fields when another project opens.
    return <Outlet key={project.key} context={project} />
  }
  // The list can be older than the project, and opening this page loads it
  // again; only then is the project really missing.
  if (isFetching) {
    return <Loading what="the project" />
  }
  if (error) {
    return (
      <LoadFailed
        what="the project"
        error={error}
        onRetry={() => void refetch()}
      />
    )
  }
  return (
    <Message title="Project not found">
      <p className="muted">
        It may have been deleted, or the link is incomplete.
      </p>
      <Link className="btn btn-primary" to="/projects">
        See all projects
      </Link>
    </Message>
  )
}
