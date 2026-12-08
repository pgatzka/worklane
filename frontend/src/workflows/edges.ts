import { MarkerType } from '@xyflow/react'
import type { Edge } from '@xyflow/react'
import type { Workflow } from '../api/types.ts'
import { findTransition } from './draft.ts'

// A description is a sentence or two; an arrow has room for a few words.
const LABEL_MAX_LENGTH = 32

function shortened(text: string) {
  return text.length > LABEL_MAX_LENGTH
    ? `${text.slice(0, LABEL_MAX_LENGTH - 1).trimEnd()}…`
    : text
}

const ARROW = { type: MarkerType.ArrowClosed, width: 18, height: 18 }

/**
 * The arrows of the diagram. A move and the move back are one line with an
 * arrow at each end.
 *
 * @param column where the column of a state begins, by its key
 */
export function edgesOf(workflow: Workflow, column: (key: string) => number) {
  // Whether a move goes in the reading direction; between two states in one
  // column, one of the two directions counts as that.
  function isForward(from: string, to: string) {
    const distance = column(to) - column(from)
    return distance > 0 || (distance === 0 && from < to)
  }

  return workflow.transitions.flatMap(({ from, to, description }): Edge[] => {
    const forward = isForward(from, to)
    const back = findTransition(workflow, { from: to, to: from })
    if (back && !forward) {
      return []
    }
    const label = [description, back?.description ?? '']
      .filter((text) => text !== '')
      .map(shortened)
      .join(' / ')
    return [
      {
        id: `${from} ${to}`,
        source: from,
        target: to,
        // A move against the reading direction goes around below.
        sourceHandle: forward ? 'out' : 'back-out',
        targetHandle: forward ? 'in' : 'back-in',
        label: label || undefined,
        markerEnd: ARROW,
        markerStart: back ? ARROW : undefined,
      },
    ]
  })
}
