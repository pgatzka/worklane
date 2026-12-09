import type { UseQueryResult } from '@tanstack/react-query'
import type { ReactNode } from 'react'
import LoadFailed from './LoadFailed.tsx'
import Loading from './Loading.tsx'

type Props<Data> = {
  /** What is loaded, such as "the projects". */
  what: string
  query: Pick<UseQueryResult<Data>, 'data' | 'error' | 'isFetching' | 'refetch'>
  children: (data: Data) => ReactNode
}

/** Shows what was loaded, or that it is loading, or why it failed. */
export default function Loaded<Data>({ what, query, children }: Props<Data>) {
  if (query.data !== undefined) {
    return children(query.data)
  }
  return query.error && !query.isFetching ? (
    <LoadFailed
      what={what}
      error={query.error}
      onRetry={() => void query.refetch()}
    />
  ) : (
    <Loading what={what} />
  )
}
