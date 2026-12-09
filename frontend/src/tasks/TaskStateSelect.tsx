import { taskStateTypeValues } from '../api/generated/schema.ts'
import type { Task } from '../api/types.ts'
import ErrorAlert from '../shared/ErrorAlert.tsx'
import { useChangeTask } from './tasks.ts'
import './TaskStateSelect.css'

type Props = { task: Task }

/**
 * Moves a task to a state that its workflow allows. The new state is shown
 * at once, and the next move is blocked until this one is saved.
 */
export default function TaskStateSelect({ task }: Props) {
  const { mutate, variables, isPending, error } = useChangeTask(
    task.project.key,
    task.key,
  )
  // Always in the order of the states: the arrow keys move a task right
  // away, and the next press has to go on in the same direction.
  const options = [task.state, ...task.moves].toSorted(
    (one, other) =>
      taskStateTypeValues.indexOf(one.type) -
        taskStateTypeValues.indexOf(other.type) ||
      one.name.localeCompare(other.name),
  )
  const shown =
    options.find(({ key }) => isPending && key === variables.state) ??
    task.state

  return (
    <>
      <select
        className="input task-state-select"
        data-type={shown.type}
        aria-label={`State of ${task.code}`}
        aria-busy={isPending}
        title={shown.description || undefined}
        value={shown.key}
        onChange={(event) => mutate({ state: event.target.value })}
      >
        {options.map(({ key, name }) => (
          <option key={key} value={key}>
            {name}
          </option>
        ))}
      </select>
      <ErrorAlert title={`Could not move ${task.code}`} error={error} />
    </>
  )
}
