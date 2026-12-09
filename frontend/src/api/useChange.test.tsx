import { QueryClientProvider } from '@tanstack/react-query'
import { act, renderHook, waitFor } from '@testing-library/react'
import { expect, test, vi } from 'vitest'
import { createQueryClient } from '../queryClient.ts'
import { useChange } from './useChange.ts'

function render(send: (value: number) => Promise<unknown>) {
  const queryClient = createQueryClient()
  return renderHook(() => useChange({ mutationFn: send }), {
    wrapper: ({ children }) => (
      <QueryClientProvider client={queryClient}>{children}</QueryClientProvider>
    ),
  }).result
}

test('ignores a change while another one is running', async () => {
  const send = vi.fn((value: number) => Promise.resolve(value))
  const change = render(send)
  act(() => {
    change.current.mutate(1)
    change.current.mutate(2)
  })
  await waitFor(() => expect(change.current.isSuccess).toBe(true))
  expect(send.mock.calls.map(([value]) => value)).toEqual([1])

  act(() => change.current.mutate(3))
  await waitFor(() => expect(change.current.data).toBe(3))
})

test('lets the next change through after a failure', async () => {
  const send = vi
    .fn<(value: number) => Promise<number>>()
    .mockRejectedValueOnce(new Error('failed'))
    .mockResolvedValueOnce(2)
  const change = render(send)
  act(() => change.current.mutate(1))
  await waitFor(() => expect(change.current.isError).toBe(true))
  act(() => change.current.mutate(2))
  await waitFor(() => expect(change.current.data).toBe(2))
})
