import { useState } from 'react'
import { limits } from '../api/generated/limits.ts'
import { taskTypeIconValues } from '../api/generated/schema.ts'
import type { TaskType } from '../api/types.ts'
import ColorPicker from '../shared/ColorPicker.tsx'
import EntryForm from '../shared/EntryForm.tsx'
import IconPicker from '../shared/IconPicker.tsx'
import { useSaveTaskType } from './taskTypes.ts'
import { typeDrawing } from './typeIcons.ts'

type Props = {
  projectKey: string
  /** Without a type, the form adds one. */
  type: TaskType | undefined
  onClose: () => void
}

export default function TaskTypeForm({ projectKey, type, onClose }: Props) {
  const [icon, setIcon] = useState(type?.icon ?? 'square_check')
  const [color, setColor] = useState(type?.color ?? 'blue')
  const { mutate, isPending, error } = useSaveTaskType(projectKey, type?.key)
  return (
    <EntryForm
      noun="type"
      initial={type}
      max={limits.CreateTaskTypeRequest}
      placeholder="Such as Bug or Story"
      saving={{
        mutate: (input, options) => mutate({ ...input, icon, color }, options),
        isPending,
        error,
      }}
      onClose={onClose}
    >
      <IconPicker
        icons={taskTypeIconValues}
        drawing={typeDrawing}
        value={icon}
        onChange={setIcon}
      />
      <ColorPicker value={color} onChange={setColor} />
    </EntryForm>
  )
}
