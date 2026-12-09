import { expect, test } from 'vitest'
import { done, inProgress, open } from '../testing.tsx'
import { linesOf } from './moves.ts'

const states = [open, inProgress, done]
const move = (from: string, to: string, description = '') => ({
  from,
  to,
  description,
})

test('draws a move and the move back as one line from the start', () => {
  const lines = linesOf(
    {
      start: 'key-open',
      states: ['key-done', 'key-progress', 'key-open'],
      transitions: [
        move('key-progress', 'key-open', 'Paused'),
        move('key-open', 'key-progress', 'Started'),
        move('key-progress', 'key-done'),
      ],
    },
    states,
  )

  expect(lines).toEqual([
    {
      from: 'key-open',
      to: 'key-progress',
      both: true,
      note: 'Started / Paused',
      label: 'Between Open and In progress, both ways',
    },
    {
      from: 'key-progress',
      to: 'key-done',
      both: false,
      note: '',
      label: 'From In progress to Done',
    },
  ])
})

test('keeps a line for moves that the start does not lead to', () => {
  const lines = linesOf(
    {
      start: 'key-open',
      states: ['key-open', 'key-progress', 'key-done'],
      transitions: [
        move('key-progress', 'key-done'),
        move('key-done', 'key-progress'),
      ],
    },
    states,
  )
  expect(lines).toHaveLength(1)
})

test('shortens a long note', () => {
  const [line] = linesOf(
    {
      start: 'key-open',
      states: ['key-open', 'key-done'],
      transitions: [move('key-open', 'key-done', 'a'.repeat(50))],
    },
    states,
  )
  expect(line?.note).toHaveLength(32)
})
