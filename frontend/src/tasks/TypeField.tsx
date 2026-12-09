import { useState } from 'react'
import type { Task, TaskType } from '../api/types.ts'
import ConfirmDialog from '../shared/ConfirmDialog.tsx'
import ErrorAlert from '../shared/ErrorAlert.tsx'
import SelectField from '../shared/SelectField.tsx'
import { useTaskTypes } from '../taskTypes/taskTypes.ts'
import { useChangeTask } from './tasks.ts'

type Props = { task: Task }

/** Gives the task another type. It asks first, because that resets the state. */
export default function TypeField({ task }: Props) {
  const { data: types, error: loadError } = useTaskTypes(task.project.key)
  const { mutate, isPending, error, reset } = useChangeTask(
    task.project.key,
    task.key,
  )
  const [next, setNext] = useState<TaskType>()

  return (
    <>
      <SelectField
        label="Type"
        value={next?.key ?? task.type.key}
        options={(types ?? [task.type]).map(({ key, name }) => ({
          value: key,
          label: name,
        }))}
        onChange={(key) => {
          reset()
          setNext(types?.find((type) => type.key === key))
        }}
      />
      <ErrorAlert title="Could not load the task types" error={loadError} />
      {next && next.key !== task.type.key && (
        <ConfirmDialog
          title={`Change the type to ${next.name}?`}
          confirmLabel="Change type"
          pending={isPending}
          error={error}
          onConfirm={() =>
            mutate({ type: next.key }, { onSuccess: () => setNext(undefined) })
          }
          onCancel={() => setNext(undefined)}
        >
          The task leaves the state “{task.state.name}” and starts again in the
          first state of the workflow of {next.name}.
        </ConfirmDialog>
      )}
    </>
  )
}
