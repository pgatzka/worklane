import { BaseEdge } from '@xyflow/react'
import type { Edge, EdgeProps } from '@xyflow/react'
import { pathThrough } from './layout.ts'
import type { Route } from './layout.ts'

export type MoveLineType = Edge<{ route: Route }, 'move'>

/** A line of the diagram, on the way that the layout found for it. */
export default function MoveLine({
  data,
  markerStart,
  markerEnd,
}: EdgeProps<MoveLineType>) {
  if (!data) {
    return null
  }
  const { points, note, notePosition } = data.route
  return (
    <BaseEdge
      path={pathThrough(points)}
      label={note || undefined}
      labelX={notePosition.x}
      labelY={notePosition.y}
      markerStart={markerStart}
      markerEnd={markerEnd}
    />
  )
}
