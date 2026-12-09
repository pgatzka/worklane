import type { ReactNode } from 'react'
import Field from './Field.tsx'

type Props = {
  label: string
  name?: string
  value: string
  options: { value: string; label: string }[]
  onChange: (value: string) => void
  /** Shown while no option is selected; it cannot be selected itself. */
  placeholder?: string
  hint?: ReactNode
  error?: string
  disabled?: boolean
}

/** One of several. */
export default function SelectField({
  label,
  name,
  value,
  options,
  onChange,
  placeholder,
  hint,
  error,
  disabled,
}: Props) {
  return (
    <Field label={label} hint={hint} error={error}>
      {(props) => (
        <select
          {...props}
          name={name}
          value={value}
          disabled={disabled}
          onChange={(event) => onChange(event.target.value)}
        >
          {placeholder !== undefined && (
            <option value="" disabled>
              {placeholder}
            </option>
          )}
          {options.map((option) => (
            <option key={option.value} value={option.value}>
              {option.label}
            </option>
          ))}
        </select>
      )}
    </Field>
  )
}
