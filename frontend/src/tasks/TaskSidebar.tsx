import { Link } from 'react-router'
import type { TaskDetails } from '../api/types.ts'
import { projectPath } from '../projects/paths.ts'
import AssigneeField from './AssigneeField.tsx'
import './TaskSidebar.css'
import TaskStateSelect from './TaskStateSelect.tsx'
import TypeField from './TypeField.tsx'

const dateFormat = new Intl.DateTimeFormat('en', {
  dateStyle: 'medium',
  timeStyle: 'short',
})

type ChangeProps = {
  label: string
  at: string
  by: string | undefined
}

/** When something happened and who did it. */
function Change({ label, at, by }: ChangeProps) {
  return (
    <div>
      <dt>{label}</dt>
      <dd>
        <time dateTime={at}>{dateFormat.format(new Date(at))}</time>{' '}
        <span className="muted">by {by ?? 'the system'}</span>
      </dd>
    </div>
  )
}

type Props = { details: TaskDetails }

/** The fields of a task beside its description. */
export default function TaskSidebar({ details }: Props) {
  const { task } = details
  return (
    <aside className="page-split-side" aria-label="Details">
      <div className="card form">
        <div className="field">
          <span className="field-label" aria-hidden="true">
            State
          </span>
          <TaskStateSelect task={task} />
        </div>
        <AssigneeField task={task} />
        <TypeField task={task} />
        <dl className="task-facts">
          <div>
            <dt>Project</dt>
            <dd>
              <Link to={projectPath(task.project.key)}>
                {task.project.name}
              </Link>
            </dd>
          </div>
          <Change
            label="Created"
            at={details.createdAt}
            by={details.createdBy}
          />
          <Change
            label="Updated"
            at={details.updatedAt}
            by={details.updatedBy}
          />
        </dl>
      </div>
    </aside>
  )
}
