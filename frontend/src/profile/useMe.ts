import { useQuery } from '@tanstack/react-query'
import { request } from '../api/http.ts'
import type { Me } from '../api/types.ts'

export const meKey = ['me']

/** The signed-in account. */
export function useMe() {
  return useQuery({
    queryKey: meKey,
    queryFn: ({ signal }) => request<Me>('/api/me', { signal }),
  })
}
