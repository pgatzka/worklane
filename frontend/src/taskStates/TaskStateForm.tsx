import { useState } from 'react'
import { limits } from '../api/generated/limits.ts'
import type { TaskState } from '../api/types.ts'
import EntryForm from '../shared/EntryForm.tsx'
import StateTypeField from './StateTypeField.tsx'
import { useSaveTaskState } from './taskStates.ts'

type Props = {
  projectKey: string
  /** Without a state, the form adds one. */
  state: TaskState | undefined
  /** When set, the type cannot be changed, for this reason. */
  fixedReason: string | undefined
  onClose: () => void
}

export default function TaskStateForm({
  projectKey,
  state,
  fixedReason,
  onClose,
}: Props) {
  const [type, setType] = useState(state?.type ?? 'in_progress')
  const { mutate, isPending, error } = useSaveTaskState(projectKey, state?.key)
  return (
    <EntryForm
      noun="state"
      initial={state}
      max={limits.CreateTaskStateRequest}
      placeholder="Such as In review or Blocked"
      saving={{
        mutate: (input, options) => mutate({ ...input, type }, options),
        isPending,
        error,
      }}
      onClose={onClose}
    >
      <StateTypeField
        value={type}
        onChange={setType}
        fixedReason={fixedReason}
      />
    </EntryForm>
  )
}
