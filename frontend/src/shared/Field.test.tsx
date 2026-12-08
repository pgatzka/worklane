import { render, screen } from '@testing-library/react'
import { expect, test } from 'vitest'
import Field from './Field.tsx'

test('keeps hint and error out of the name and links them to the input', () => {
  render(
    <Field label="Name" hint="Up to 10 letters" error="Enter a name.">
      {(props) => <input {...props} />}
    </Field>,
  )

  const input = screen.getByRole('textbox', { name: 'Name' })
  const texts = input
    .getAttribute('aria-describedby')!
    .split(' ')
    .map((id) => document.getElementById(id)?.textContent)
  expect(texts).toEqual(['Up to 10 letters', 'Enter a name.'])
  expect(input.getAttribute('aria-invalid')).toBe('true')
})

test('describes nothing without hint and error', () => {
  render(<Field label="Name">{(props) => <input {...props} />}</Field>)

  const input = screen.getByLabelText('Name')
  expect(input.hasAttribute('aria-describedby')).toBe(false)
  expect(input.hasAttribute('aria-invalid')).toBe(false)
})
