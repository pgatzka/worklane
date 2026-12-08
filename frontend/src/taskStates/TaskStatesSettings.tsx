import EditableList from '../shared/EditableList.tsx'
import Loaded from '../shared/Loaded.tsx'
import { taskCountText } from '../shared/taskCountText.ts'
import TaskStateBadge from './TaskStateBadge.tsx'
import TaskStateForm from './TaskStateForm.tsx'
import {
  neededReason,
  useDeleteTaskState,
  useTaskStates,
} from './taskStates.ts'
import './TaskStatesSettings.css'

type Props = { projectKey: string }

/** The task states of a project, in its settings. */
export default function TaskStatesSettings({ projectKey }: Props) {
  const states = useTaskStates(projectKey)
  const deletion = useDeleteTaskState(projectKey)
  return (
    <Loaded what="the task states" query={states}>
      {(items) => (
        <EditableList
          title="Task states"
          noun="state"
          items={items}
          row={(state) => (
            <>
              <span className="state-row-type">
                <TaskStateBadge type={state.type} />
              </span>
              <span className="list-item-text">
                <span className="list-item-name">{state.name}</span>
                <span className="list-item-note">{state.description}</span>
              </span>
              <span className="list-item-note">
                {taskCountText(state.taskCount)}
              </span>
            </>
          )}
          keepReason={(state) =>
            state.taskCount > 0
              ? 'Tasks are in it, so it cannot be deleted'
              : neededReason(state, items)
          }
          deleteWarning="The state is also taken out of every workflow. This cannot be undone."
          form={(state, close) => (
            <TaskStateForm
              projectKey={projectKey}
              state={state}
              fixedReason={state && neededReason(state, items)}
              onClose={close}
            />
          )}
          deletion={deletion}
        >
          Every task of this project is in one of these states. Each state
          counts as open, in progress or done.
        </EditableList>
      )}
    </Loaded>
  )
}
