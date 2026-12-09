import { expect, test } from 'vitest'
import type { Workflow } from '../api/types.ts'
import { done, inProgress, open } from '../testing.tsx'
import {
  problemsOf,
  sameWorkflow,
  stuckStates,
  toggleState,
  toggleTransition,
} from './draft.ts'

const backlog = { ...open, key: 'key-backlog', name: 'Backlog' }
const states = [backlog, open, inProgress, done]
const move = (from: string, to: string) => ({ from, to, description: '' })

const workflow: Workflow = {
  start: 'key-open',
  states: ['key-open', 'key-progress', 'key-done'],
  transitions: [
    move('key-open', 'key-progress'),
    move('key-progress', 'key-done'),
  ],
}

test('takes the transitions of a state out with it', () => {
  expect(toggleState(workflow, inProgress, states)).toEqual({
    start: 'key-open',
    states: ['key-open', 'key-done'],
    transitions: [],
  })
})

test('starts in another open state when the start state goes', () => {
  const both = toggleState(workflow, backlog, states)
  expect(both.start).toBe('key-open')
  const changed = toggleState(both, open, states)
  expect(changed.start).toBe('key-backlog')

  const none = toggleState(changed, backlog, states)
  expect(none.start).toBe('')
  expect(toggleState(none, open, states).start).toBe('key-open')
})

test('names what is missing', () => {
  expect(problemsOf(workflow, states)).toEqual([])
  expect(problemsOf({ ...workflow, start: '' }, states)[0]).toContain(
    'open state',
  )
  expect(problemsOf(toggleState(workflow, done, states), states)[0]).toContain(
    'Add a done state',
  )
  expect(
    problemsOf(
      toggleTransition(workflow, { from: 'key-open', to: 'key-progress' }),
      states,
    )[0],
  ).toContain('lead from the start state')
})

test('finds the states that a task cannot be finished from', () => {
  expect(stuckStates(workflow, states)).toEqual([])
  const blocked = toggleTransition(
    toggleTransition(workflow, { from: 'key-progress', to: 'key-done' }),
    { from: 'key-open', to: 'key-done' },
  )
  expect(problemsOf(blocked, states)).toEqual([])
  expect(stuckStates(blocked, states)).toEqual([inProgress])
})

test('copes with a loop', () => {
  const loop = toggleTransition(
    toggleTransition(workflow, { from: 'key-progress', to: 'key-done' }),
    { from: 'key-progress', to: 'key-open' },
  )
  expect(problemsOf(loop, states)).toHaveLength(1)
})

test('compares workflows without regard to order', () => {
  expect(
    sameWorkflow(workflow, {
      ...workflow,
      states: workflow.states.toReversed(),
      transitions: workflow.transitions.toReversed(),
    }),
  ).toBe(true)
  expect(sameWorkflow(workflow, { ...workflow, transitions: [] })).toBe(false)
})
