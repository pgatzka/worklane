import { Link, useParams } from 'react-router'
import { hasCode } from '../api/errors.ts'
import { projectPath } from '../projects/paths.ts'
import { useProject } from '../projects/useProject.ts'
import Loaded from '../shared/Loaded.tsx'
import Message from '../shared/Message.tsx'
import TaskContent from './TaskContent.tsx'
import { useTask } from './tasks.ts'

/** The task of the address. */
export default function TaskPage() {
  const project = useProject()
  const { taskKey = '' } = useParams()
  const query = useTask(project.key, taskKey)
  const elsewhere = query.data && query.data.task.project.key !== project.key

  if (elsewhere || (!query.data && hasCode(query.error, 'not_found'))) {
    return (
      <Message title="Task not found">
        <p className="muted">
          It may have been deleted, or the link is incomplete.
        </p>
        <Link className="btn btn-primary" to={projectPath(project.key)}>
          Go to {project.name}
        </Link>
      </Message>
    )
  }
  return (
    <Loaded what="the task" query={query}>
      {(details) => <TaskContent key={details.task.key} details={details} />}
    </Loaded>
  )
}
