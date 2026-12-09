import type { Task } from '../api/types.ts'
import ErrorAlert from '../shared/ErrorAlert.tsx'
import SelectField from '../shared/SelectField.tsx'
import { useAssignees, useChangeTask } from './tasks.ts'

type Props = { task: Task }

/** Gives the task to an account or to nobody. */
export default function AssigneeField({ task }: Props) {
  const { data: accounts = [], error: loadError } = useAssignees()
  const { mutate, variables, isPending, error } = useChangeTask(
    task.project.key,
    task.key,
  )
  const assigned = task.assignee?.key ?? ''
  const shown = isPending ? (variables.assignee?.account ?? '') : assigned
  // An inactive account keeps its tasks but gets no new ones.
  const options = accounts.filter(({ key, active }) => active || key === shown)
  if (task.assignee && !options.some(({ key }) => key === assigned)) {
    options.push(task.assignee)
  }

  return (
    <>
      <SelectField
        label="Assignee"
        value={shown}
        options={[
          { value: '', label: 'Nobody' },
          ...options.map(({ key, username, active }) => ({
            value: key,
            label: active ? username : `${username} (inactive)`,
          })),
        ]}
        onChange={(key) =>
          mutate({ assignee: { account: key === '' ? null : key } })
        }
      />
      <ErrorAlert title="Could not load the accounts" error={loadError} />
      <ErrorAlert title="Could not change the assignee" error={error} />
    </>
  )
}
