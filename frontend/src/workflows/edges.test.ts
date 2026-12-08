import { expect, test } from 'vitest'
import { edgesOf } from './edges.ts'

const columns: Record<string, number> = { open: 0, doing: 1, done: 2 }
const column = (key: string) => columns[key] ?? 0

test('draws a move and the move back as one line', () => {
  const edges = edgesOf(
    {
      start: 'open',
      states: ['open', 'doing', 'done'],
      transitions: [
        { from: 'doing', to: 'open', description: 'Paused' },
        { from: 'open', to: 'doing', description: 'Started' },
        { from: 'done', to: 'open', description: '' },
      ],
    },
    column,
  )

  expect(
    edges.map(({ id, label, sourceHandle }) => ({ id, label, sourceHandle })),
  ).toEqual([
    { id: 'open doing', label: 'Started / Paused', sourceHandle: 'out' },
    { id: 'done open', label: undefined, sourceHandle: 'back-out' },
  ])
})

test('shortens a long description', () => {
  const [edge] = edgesOf(
    {
      start: 'open',
      states: ['open', 'done'],
      transitions: [{ from: 'open', to: 'done', description: 'a'.repeat(50) }],
    },
    column,
  )
  expect(edge?.label).toHaveLength(32)
})
