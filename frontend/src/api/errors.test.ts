import { expect, test } from 'vitest'
import { errorText, NoAnswerError, RefusedError } from './errors.ts'
import { errorCodeValues } from './generated/schema.ts'

test.each(errorCodeValues)('has a text of its own for %s', (code) => {
  const text = errorText(new RefusedError(409, code, 'from the server'))
  expect(text).not.toBe('from the server')
  expect(text).not.toContain('connection')
})

test('blames the connection only without an answer', () => {
  expect(errorText(new NoAnswerError())).toContain('Check your connection')
  expect(errorText(new Error('a bug'))).not.toContain('connection')
})

test('shows the text of a code it does not know', () => {
  const error = new RefusedError(409, 'brand_new' as never, 'A new rule.')
  expect(errorText(error)).toBe('A new rule.')
})
