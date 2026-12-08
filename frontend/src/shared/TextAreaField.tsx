import Field from './Field.tsx'

type Props = {
  label: string
  value: string
  onChange: (value: string) => void
  maxLength: number
  rows?: number
}

/** Several lines of text. It never has to be filled in. */
export default function TextAreaField({
  label,
  value,
  onChange,
  maxLength,
  rows = 4,
}: Props) {
  return (
    <Field label={`${label} (optional)`}>
      {(props) => (
        <textarea
          {...props}
          rows={rows}
          maxLength={maxLength}
          value={value}
          onChange={(event) => onChange(event.target.value)}
        />
      )}
    </Field>
  )
}
