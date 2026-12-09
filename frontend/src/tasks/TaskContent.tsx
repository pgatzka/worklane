import { Pencil, Trash2 } from 'lucide-react'
import { useState } from 'react'
import type { TaskDetails } from '../api/types.ts'
import PageHeader from '../layout/PageHeader.tsx'
import { projectPath } from '../projects/paths.ts'
import ProjectCode from '../projects/ProjectCode.tsx'
import { usePageTitle } from '../shared/usePageTitle.ts'
import TaskTypeIcon from '../taskTypes/TaskTypeIcon.tsx'
import DeleteTaskDialog from './DeleteTaskDialog.tsx'
import EditTaskForm from './EditTaskForm.tsx'
import './TaskContent.css'
import TaskDescription from './TaskDescription.tsx'
import TaskSidebar from './TaskSidebar.tsx'

type Props = { details: TaskDetails }

/** A task with the controls to work on it. */
export default function TaskContent({ details }: Props) {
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
