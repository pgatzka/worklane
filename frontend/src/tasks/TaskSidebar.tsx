import { Link } from 'react-router'
import type { TaskDetails } from '../api/types.ts'
import { projectPath } from '../projects/paths.ts'
import AssigneeField from './AssigneeField.tsx'
import './TaskSidebar.css'
import TaskFact from './TaskFact.tsx'
import TaskStateSelect from './TaskStateSelect.tsx'
import TypeField from './TypeField.tsx'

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
          <TaskFact
            label="Created"
            at={details.createdAt}
            by={details.createdBy}
          />
          <TaskFact
            label="Updated"
            at={details.updatedAt}
            by={details.updatedBy}
          />
        </dl>
      </div>
    </aside>
  )
}
