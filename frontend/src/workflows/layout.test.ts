import { expect, test } from 'vitest'
import { NODE_WIDTH, placeStates } from './layout.ts'

const move = (from: string, to: string) => ({ from, to, description: '' })

test('lays the states out from left to right along the transitions', () => {
  const positions = placeStates({
    start: 'open',
    states: ['done', 'doing', 'open'],
    transitions: [move('open', 'doing'), move('doing', 'done')],
  })

  const x = (key: string) => positions.get(key)?.x ?? Number.NaN
  expect(x('open') + NODE_WIDTH).toBeLessThan(x('doing'))
  expect(x('doing') + NODE_WIDTH).toBeLessThan(x('done'))
})

test('places every state, also one without transitions and in a loop', () => {
  const positions = placeStates({
    start: 'open',
    states: ['open', 'doing', 'done', 'cancelled'],
    transitions: [
      move('open', 'doing'),
      move('doing', 'open'),
      move('doing', 'done'),
      move('done', 'open'),
    ],
  })

  const places = [...positions.values()].map(({ x, y }) => `${x} ${y}`)
  expect(new Set(places).size).toBe(4)
})
