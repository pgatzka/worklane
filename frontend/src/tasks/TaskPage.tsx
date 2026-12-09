import { Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import { Link, useParams } from 'react-router'
import { hasCode } from '../api/errors.ts'
import type { TaskDetails } from '../api/types.ts'
import PageHeader from '../layout/PageHeader.tsx'
import { projectPath } from '../projects/paths.ts'
import ProjectCode from '../projects/ProjectCode.tsx'
import { useProject } from '../projects/useProject.ts'
import Loaded from '../shared/Loaded.tsx'
import Message from '../shared/Message.tsx'
import { usePageTitle } from '../shared/usePageTitle.ts'
import TaskTypeIcon from '../taskTypes/TaskTypeIcon.tsx'
import DeleteTaskDialog from './DeleteTaskDialog.tsx'
import EditTaskForm from './EditTaskForm.tsx'
import TaskDescription from './TaskDescription.tsx'
import './TaskPage.css'
import { useTask } from './tasks.ts'
import TaskSidebar from './TaskSidebar.tsx'

type Props = { details: TaskDetails }

function TaskContent({ details }: Props) {
  const { task } = details
  usePageTitle(`${task.code} ${task.title}`)
  const [editing, setEditing] = useState(false)
  // After editing, the focus goes back to the button that started it.
  const [edited, setEdited] = useState(false)
  const [deleting, setDeleting] = useState(false)

  function edit() {
    setEditing(true)
    setEdited(true)
  }

  return (
    <div className="page">
      <PageHeader
        back={{ to: projectPath(task.project.key), label: task.project.name }}
        title={task.title}
      >
        <TaskTypeIcon type={task.type} label={task.type.name} />
        <ProjectCode code={task.code} />
        {!editing && (
          <div className="task-actions">
            <button
              type="button"
              className="btn btn-ghost"
              // oxlint-disable-next-line jsx-a11y/no-autofocus -- see above
              autoFocus={edited}
              onClick={edit}
            >
              <Pencil aria-hidden="true" />
              Edit
            </button>
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => setDeleting(true)}
            >
              <Trash2 aria-hidden="true" />
              Delete
            </button>
          </div>
        )}
      </PageHeader>

      <div className="page-split">
        <TaskSidebar details={details} />
        {editing ? (
          <EditTaskForm details={details} onClose={() => setEditing(false)} />
        ) : (
          <TaskDescription details={details} onEdit={edit} />
        )}
      </div>
      {deleting && (
        <DeleteTaskDialog task={task} onClose={() => setDeleting(false)} />
      )}
    </div>
  )
}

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
