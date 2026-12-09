import { expect, test } from 'vitest'
import { layOut, NODE_HEIGHT, pathThrough } from './layout.ts'
import { linesOf } from './moves.ts'

const move = (from: string, to: string, description = '') => ({
  from,
  to,
  description,
})

const straight = {
  start: 'open',
  states: ['done', 'doing', 'open'],
  transitions: [move('open', 'doing'), move('doing', 'done')],
}

test('lays the states out from top to bottom along the transitions', () => {
  const { positions } = layOut(straight, linesOf(straight, []))

  const y = (key: string) => positions.get(key)?.y ?? Number.NaN
  expect(y('open') + NODE_HEIGHT).toBeLessThan(y('doing'))
  expect(positions.get('open')?.x).toBe(positions.get('doing')?.x)
})

test('leaves room for a note between two boxes', () => {
  const gap = (note: string) => {
    const workflow = {
      start: 'open',
      states: ['open', 'done'],
      transitions: [move('open', 'done', note)],
    }
    const { positions } = layOut(workflow, linesOf(workflow, []))
    return positions.get('done')!.y - positions.get('open')!.y - NODE_HEIGHT
  }
  expect(gap('Tested') - gap('')).toBeGreaterThan(15)
})

test('places every state, also one without transitions and in a loop', () => {
  const workflow = {
    start: 'open',
    states: ['open', 'doing', 'done', 'cancelled'],
    transitions: [
      move('open', 'doing'),
      move('doing', 'open'),
      move('doing', 'done'),
      move('done', 'open'),
    ],
  }
  const { positions, routes } = layOut(workflow, linesOf(workflow, []))

  const places = [...positions.values()].map(({ x, y }) => `${x} ${y}`)
  expect(new Set(places).size).toBe(4)
  expect(routes).toHaveLength(3)
})

test('draws a path through the points', () => {
  expect(
    pathThrough([
      { x: 0, y: 0 },
      { x: 10, y: 10 },
      { x: 20, y: 0 },
    ]),
  ).toBe('M 0 0 Q 10 10 20 0')
})
