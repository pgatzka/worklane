import type { TaskState, Workflow } from '../api/types.ts'

// The changes a user can make to a workflow. Every key is one of a state.

export type Move = { from: string; to: string }

const isMove =
  ({ from, to }: Move) =>
  (transition: Move) =>
    transition.from === from && transition.to === to

export function findTransition(workflow: Workflow, move: Move) {
  return workflow.transitions.find(isMove(move))
}

/** Adds a state, or takes it out with its transitions. */
export function toggleState(
  workflow: Workflow,
  state: TaskState,
  states: TaskState[],
): Workflow {
  const openIn = (keys: string[]) =>
    states.find(({ key, type }) => type === 'open' && keys.includes(key))?.key
  if (!workflow.states.includes(state.key)) {
    const keys = [...workflow.states, state.key]
    return {
      ...workflow,
      states: keys,
      // The first open state is the start until another one is chosen.
      start: workflow.start || (openIn(keys) ?? ''),
    }
  }
  const keys = workflow.states.filter((key) => key !== state.key)
  return {
    states: keys,
    start: workflow.start === state.key ? (openIn(keys) ?? '') : workflow.start,
    transitions: workflow.transitions.filter(
      ({ from, to }) => from !== state.key && to !== state.key,
    ),
  }
}

export function toggleTransition(workflow: Workflow, move: Move): Workflow {
  return {
    ...workflow,
    transitions: findTransition(workflow, move)
      ? workflow.transitions.filter((each) => !isMove(move)(each))
      : [...workflow.transitions, { ...move, description: '' }],
  }
}

export function describeTransition(
  workflow: Workflow,
  move: Move,
  description: string,
): Workflow {
  return {
    ...workflow,
    transitions: workflow.transitions.map((each) =>
      isMove(move)(each) ? { ...each, description } : each,
    ),
  }
}

/** The keys of the states a task can get to from the start. */
function reachable({ start, transitions }: Workflow) {
  const reached = new Set([start])
  // A set also visits what is added while it is being read.
  for (const key of reached) {
    for (const { from, to } of transitions) {
      if (from === key) {
        reached.add(to)
      }
    }
  }
  return reached
}

/** What is missing before the workflow can be saved; see WorkflowService. */
export function problemsOf(workflow: Workflow, states: TaskState[]) {
  const done = states.filter(
    ({ key, type }) => type === 'done' && workflow.states.includes(key),
  )
  if (workflow.start === '') {
    return ['Add an open state for new tasks to start in.']
  }
  if (done.length === 0) {
    return ['Add a done state, so that a task can be finished.']
  }
  const reached = reachable(workflow)
  return done.some(({ key }) => reached.has(key))
    ? []
    : ['Allow moves that lead from the start state to a done state.']
}

/**
 * The states that a task can get to but not finish from. The workflow can
 * be saved like this; the user should know.
 */
export function stuckStates(workflow: Workflow, states: TaskState[]) {
  const isDone = (key: string) =>
    states.some((state) => state.key === key && state.type === 'done')
  const fromStart = reachable(workflow)
  return states.filter(
    ({ key }) =>
      fromStart.has(key) &&
      ![...reachable({ ...workflow, start: key })].some(isDone),
  )
}

/** The same workflow gives the same text, whatever the order it is in. */
function fingerprint({ start, states, transitions }: Workflow) {
  return JSON.stringify([
    start,
    states.toSorted(),
    transitions
      .map(({ from, to, description }) => `${from} ${to} ${description.trim()}`)
      .toSorted(),
  ])
}

export function sameWorkflow(one: Workflow, other: Workflow) {
  return fingerprint(one) === fingerprint(other)
}
