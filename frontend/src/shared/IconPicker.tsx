import type { LucideIcon } from 'lucide-react'
import { useId } from 'react'

type Props<Name extends string> = {
  icons: readonly Name[]
  drawing: (icon: Name) => { label: string; Icon: LucideIcon }
  value: Name
  onChange: (icon: Name) => void
}

export default function IconPicker<Name extends string>({
  icons,
  drawing,
  value,
  onChange,
}: Props<Name>) {
  const name = useId()
  return (
    <fieldset className="options">
      <legend className="field-label">Icon</legend>
      <div className="option-list">
        {icons.map((icon) => {
          const { label, Icon } = drawing(icon)
          return (
            <label key={icon} className="option-tile" title={label}>
              <input
                type="radio"
                name={name}
                aria-label={label}
                checked={value === icon}
                onChange={() => onChange(icon)}
              />
              <Icon aria-hidden="true" />
            </label>
          )
        })}
      </div>
    </fieldset>
  )
}
