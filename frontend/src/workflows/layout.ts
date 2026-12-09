import { Graph, layout } from '@dagrejs/dagre'
import type { Workflow } from '../api/types.ts'
import type { Line } from './moves.ts'

/** The size of a state in the diagram. */
export const NODE_WIDTH = 184
export const NODE_HEIGHT = 56

// About the size of a letter of a note.
const LETTER_WIDTH = 7
const NOTE_HEIGHT = 24

export type Point = { x: number; y: number }

/** A line with its way around the boxes and the middle of its note. */
export type Route = Line & { points: Point[]; notePosition: Point }

export type Layout = {
  /** The top left corner of each box, by the key of the state. */
  positions: Map<string, Point>
  routes: Route[]
}

/**
 * Lays a workflow out from top to bottom along its lines, beginning with the
 * start state. Between two boxes is room for the note of the line.
 */
export function layOut(workflow: Workflow, lines: Line[]): Layout {
  const graph = new Graph()
  graph.setGraph({
    rankdir: 'TB',
    nodesep: 40,
    edgesep: 24,
    ranksep: 48,
  })
  // The start state first, so that it is the first of its row.
  const keys = workflow.states.toSorted(
    (one, other) =>
      Number(other === workflow.start) - Number(one === workflow.start),
  )
  for (const key of keys) {
    graph.setNode(key, { width: NODE_WIDTH, height: NODE_HEIGHT })
  }
  for (const { from, to, note } of lines) {
    graph.setEdge(from, to, {
      width: note === '' ? 0 : (note.length + 4) * LETTER_WIDTH,
      height: note === '' ? 0 : NOTE_HEIGHT,
      labelpos: 'c',
    })
  }
  layout(graph)

  return {
    positions: new Map(
      keys.map((key) => {
        // dagre gives the center of a node.
        const { x, y } = graph.node(key)
        return [key, { x: x - NODE_WIDTH / 2, y: y - NODE_HEIGHT / 2 }]
      }),
    ),
    routes: lines.map((line) => {
      const { points, x, y } = graph.edge(
        line.from,
        line.to,
      ) as Partial<Point> & {
        points: Point[]
      }
      return { ...line, points, notePosition: { x: x ?? 0, y: y ?? 0 } }
    }),
  }
}

/** A path that rounds the corners at the points between the ends. */
export function pathThrough(points: Point[]) {
  const [first, ...rest] = points
  const last = rest.pop()
  if (!first || !last) {
    return ''
  }
  const curves = rest.map((point, index) => {
    const next = rest[index + 1]
    const end = next
      ? { x: (point.x + next.x) / 2, y: (point.y + next.y) / 2 }
      : last
    return `Q ${point.x} ${point.y} ${end.x} ${end.y}`
  })
  // The path ends with what leads to the last point, because that turns the
  // arrowhead.
  const end = curves.length === 0 ? [`L ${last.x} ${last.y}`] : curves
  return [`M ${first.x} ${first.y}`, ...end].join(' ')
}
