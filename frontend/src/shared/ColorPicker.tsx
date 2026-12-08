import { useId } from 'react'
import { colorValues } from '../api/generated/schema.ts'
import type { Color } from '../api/types.ts'
import { colorLabels } from './colors.ts'

type Props = {
  value: Color
  onChange: (color: Color) => void
}

export default function ColorPicker({ value, onChange }: Props) {
  const name = useId()
  return (
    <fieldset className="options">
      <legend className="field-label">Color</legend>
      <div className="option-list">
        {colorValues.map((color) => (
          <label
            key={color}
            className="option-swatch"
            data-color={color}
            title={colorLabels[color]}
          >
            <input
              type="radio"
              name={name}
              aria-label={colorLabels[color]}
              checked={value === color}
              onChange={() => onChange(color)}
            />
          </label>
        ))}
      </div>
    </fieldset>
  )
}
