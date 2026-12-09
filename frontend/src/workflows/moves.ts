import type { TaskState, Workflow } from '../api/types.ts'
import { findTransition } from './draft.ts'

/** One line of the diagram: a move, or a move and the move back. */
export type Line = {
  from: string
  to: string
  both: boolean
  /** Short enough for a line. */
  note: string
  /** The line in words. */
  label: string
}

const NOTE_MAX_LENGTH = 32

function shortened(text: string, length: number) {
  return text.length > length ? `${text.slice(0, length - 1).trimEnd()}…` : text
}

/** How many moves each state is away from the start. */
function distances({ start, transitions }: Workflow) {
  const distance = new Map([[start, 0]])
  // A map also visits what is added while it is being read.
  for (const [key, moves] of distance) {
    for (const { from, to } of transitions) {
      if (from === key && !distance.has(to)) {
        distance.set(to, moves + 1)
      }
    }
  }
  return distance
}

/**
 * The lines of the diagram. A move and the move back are one line that
 * leads away from the start.
 */
export function linesOf(workflow: Workflow, states: TaskState[]): Line[] {
  const distance = distances(workflow)
  const order = (key: string) =>
    (distance.get(key) ?? workflow.states.length) * workflow.states.length +
    workflow.states.indexOf(key)
  const name = (key: string) =>
    states.find((state) => state.key === key)?.name ?? ''

  return workflow.transitions.flatMap(({ from, to, description }) => {
    const back = findTransition(workflow, { from: to, to: from })
    if (back && order(from) > order(to)) {
      return []
    }
    const notes = [description, back?.description ?? ''].filter(Boolean)
    return [
      {
        from,
        to,
        both: back !== undefined,
        note: notes
          .map((note) => shortened(note, NOTE_MAX_LENGTH / notes.length))
          .join(' / '),
        label: back
          ? `Between ${name(from)} and ${name(to)}, both ways`
          : `From ${name(from)} to ${name(to)}`,
      },
    ]
  })
}
