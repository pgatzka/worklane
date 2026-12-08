import { Link } from 'react-router'
import { workflowPath } from '../projects/paths.ts'
import EditableList from '../shared/EditableList.tsx'
import Loaded from '../shared/Loaded.tsx'
import { taskCountText } from '../shared/taskCountText.ts'
import TaskTypeForm from './TaskTypeForm.tsx'
import TaskTypeIcon from './TaskTypeIcon.tsx'
import { useDeleteTaskType, useTaskTypes } from './taskTypes.ts'

type Props = { projectKey: string }

/** The task types of a project, in its settings. */
export default function TaskTypesSettings({ projectKey }: Props) {
  const types = useTaskTypes(projectKey)
  const deletion = useDeleteTaskType(projectKey)

  return (
    <Loaded what="the task types" query={types}>
      {(items) => (
        <EditableList
          title="Task types"
          noun="type"
          items={items}
          row={(type) => (
            <>
              <TaskTypeIcon type={type} />
              <span className="list-item-text">
                <span className="list-item-name">{type.name}</span>
                <span className="list-item-note">{type.description}</span>
              </span>
              <span className="list-item-note">
                {taskCountText(type.taskCount)}
              </span>
              <Link
                to={workflowPath(projectKey, type.key)}
                aria-label={`Workflow of ${type.name}`}
              >
                Workflow
              </Link>
            </>
          )}
          keepReason={(type) =>
            type.taskCount > 0
              ? 'Tasks have it, so it cannot be deleted'
              : items.length === 1
                ? 'The only type; a project needs one'
                : undefined
          }
          deleteWarning="The workflow of the type is deleted with it. This cannot be undone."
          form={(type, close) => (
            <TaskTypeForm projectKey={projectKey} type={type} onClose={close} />
          )}
          deletion={deletion}
        >
          Every task of this project has one of these types. The workflow of a
          type says how its tasks move from state to state.
        </EditableList>
      )}
    </Loaded>
  )
}
