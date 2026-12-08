import { useId } from 'react'
import { taskStateTypeValues } from '../api/generated/schema.ts'
import type { TaskStateType } from '../api/types.ts'
import './StateTypeField.css'
import { stateTypeHints, stateTypeLabels } from './stateTypes.ts'

type Props = {
  value: TaskStateType
  onChange: (type: TaskStateType) => void
  /** When set, the type cannot be changed, for this reason. */
  fixedReason: string | undefined
}

/** What a state counts as: one of few, drawn as one control. */
export default function StateTypeField({
  value,
  onChange,
  fixedReason,
}: Props) {
  const id = useId()
  return (
    <fieldset className="options" aria-describedby={`${id}-hint`}>
      <legend className="field-label">Counts as</legend>
      <div className="state-types">
        {taskStateTypeValues.map((type) => (
          <label key={type} className="state-type">
            <input
              type="radio"
              name={id}
              checked={value === type}
              disabled={fixedReason !== undefined && value !== type}
              onChange={() => onChange(type)}
            />
            {stateTypeLabels[type]}
          </label>
        ))}
      </div>
      <span id={`${id}-hint`} className="field-hint">
        {fixedReason ? `${fixedReason}.` : stateTypeHints[value]}
      </span>
    </fieldset>
  )
}
