import { useQueryClient } from '@tanstack/react-query'
import type { components } from '../api/generated/schema.ts'
import { request } from '../api/http.ts'
import type { Me } from '../api/types.ts'
import { useChange } from '../api/useChange.ts'
import { meKey } from './useMe.ts'

type AvatarRequest = components['schemas']['AvatarRequest']

export function useChangeAvatar() {
  const queryClient = useQueryClient()
  return useChange({
    mutationFn: (avatar: AvatarRequest) =>
      request<Me>('/api/me/avatar', { method: 'PUT', body: avatar }),
    onSuccess: (me) => queryClient.setQueryData(meKey, me),
  })
}
