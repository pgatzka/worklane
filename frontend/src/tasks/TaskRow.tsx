import { Link } from 'react-router'
import type { Task } from '../api/types.ts'
import Avatar from '../profile/Avatar.tsx'
import { projectPath, taskPath } from '../projects/paths.ts'
import TaskTypeIcon from '../taskTypes/TaskTypeIcon.tsx'
import './TaskRow.css'
import TaskStateSelect from './TaskStateSelect.tsx'

type Props = {
  task: Task
  /** In a list with the tasks of several projects. */
  showProject: boolean
}

export default function TaskRow({ task, showProject }: Props) {
  const { project, type, assignee } = task
  return (
    <li className="list-item task-row">
      <div className="task-row-heading">
        <TaskTypeIcon type={type} label={type.name} />
        <span className="task-row-code mono">{task.code}</span>
        <h3 className="task-row-title">
          <Link to={taskPath(project.key, task.key)}>{task.title}</Link>
        </h3>
      </div>
      <div className="task-row-meta">
        {showProject && (
          <Link className="task-row-project" to={projectPath(project.key)}>
            {project.name}
          </Link>
        )}
        {assignee && (
          <span
            className="task-row-assignee"
            title={`Assigned to ${assignee.username}`}
          >
            <Avatar icon={assignee.avatarIcon} color={assignee.avatarColor} />
            <span className="task-row-assignee-name">
              <span className="visually-hidden">Assigned to </span>
              {assignee.username}
              {!assignee.active && ' (inactive)'}
            </span>
          </span>
        )}
        <TaskStateSelect task={task} />
      </div>
      {task.excerpt && <p className="task-row-excerpt">{task.excerpt}</p>}
    </li>
  )
}
