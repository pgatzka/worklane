import type { ReactNode, Ref } from 'react'
import Field from './Field.tsx'

type Props = {
  label: string
  name?: string
  value: string
  onChange: (value: string) => void
  hint?: ReactNode
  error?: string
  maxLength?: number
  placeholder?: string
  inputRef?: Ref<HTMLInputElement>
}

/** One line of text. */
export default function TextField({
  label,
  value,
  onChange,
  hint,
  error,
  inputRef,
  ...input
}: Props) {
  return (
    <Field label={label} hint={hint} error={error}>
      {(props) => (
        <input
          {...props}
          {...input}
          ref={inputRef}
          autoComplete="off"
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </Field>
  )
}
