import { expect, test } from 'vitest'
import { NODE_WIDTH, placeStates } from './layout.ts'

const move = (fromStateId: string, toStateId: string) => ({
  fromStateId,
  toStateId,
  description: '',
})

test('lays the states out from left to right along the transitions', () => {
  const positions = placeStates({
    startStateId: 'open',
    stateIds: ['done', 'doing', 'open'],
    transitions: [move('open', 'doing'), move('doing', 'done')],
  })

  const x = (id: string) => positions.get(id)?.x ?? Number.NaN
  expect(x('open') + NODE_WIDTH).toBeLessThan(x('doing'))
  expect(x('doing') + NODE_WIDTH).toBeLessThan(x('done'))
})

test('places every state, also one without transitions and in a loop', () => {
  const positions = placeStates({
    startStateId: 'open',
    stateIds: ['open', 'doing', 'done', 'cancelled'],
    transitions: [
      move('open', 'doing'),
      move('doing', 'open'),
      move('doing', 'done'),
      move('done', 'open'),
    ],
  })

  expect([...positions.keys()].toSorted()).toEqual([
    'cancelled',
    'doing',
    'done',
    'open',
  ])
  const places = [...positions.values()].map(({ x, y }) => `${x} ${y}`)
  expect(new Set(places).size).toBe(4)
})
