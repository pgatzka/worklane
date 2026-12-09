import { useMutation } from '@tanstack/react-query'
import type { MutateOptions, UseMutationOptions } from '@tanstack/react-query'
import { useState } from 'react'

/** Lets one change through at a time. */
function createGate() {
  let closed = false
  return {
    enter() {
      const free = !closed
      closed = true
      return free
    },
    leave() {
      closed = false
    },
  }
}

/**
 * Every change of data goes through this hook. isPending disables a button
 * only with the next render, which is too late for the second click of a
 * double click, so a change is ignored while another one is running.
 */
export function useChange<Answer, Variables>(
  options: UseMutationOptions<Answer, Error, Variables>,
) {
  const mutation = useMutation(options)
  const [gate] = useState(createGate)

  function mutate(
    variables: Variables,
    callbacks: Pick<
      MutateOptions<Answer, Error, Variables>,
      'onSuccess' | 'onError'
    > = {},
  ) {
    if (gate.enter()) {
      mutation.mutate(variables, { ...callbacks, onSettled: gate.leave })
    }
  }

  return { ...mutation, mutate }
}
