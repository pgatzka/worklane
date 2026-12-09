import type { ErrorCode } from './types.ts'

/** The server did not answer, or not in time. */
export class NoAnswerError extends Error {}

/** The server answered that it did not do what it was asked to. */
export class RefusedError extends Error {
  status: number
  /** Missing when the answer is not one of the backend, but of a proxy. */
  code: ErrorCode | undefined

  constructor(status: number, code?: ErrorCode, detail?: string) {
    super(detail ?? `The server answered with status ${status}.`)
    this.status = status
    this.code = code
  }
}

export function hasCode(error: unknown, code: ErrorCode) {
  return error instanceof RefusedError && error.code === code
}

const texts: Record<ErrorCode, string> = {
  invalid: 'The server did not accept the input.',
  not_signed_in: 'Your session has ended. Sign in again.',
  forbidden: 'You are not allowed to do this. Reload the page and try again.',
  not_found: 'It no longer exists. Someone may have deleted it.',
  code_taken: 'Another project has this code. Choose a different one.',
  name_taken: 'This name is taken. Choose a different one.',
  last_open:
    'A project needs at least one open state. Add another open state first.',
  last_done:
    'A project needs at least one done state. Add another done state first.',
  last_type: 'A project needs at least one task type. Add another type first.',
  is_start:
    'New tasks of a task type start in this state. Give the workflow of that type another start state first.',
  needed_by_workflow:
    'The workflow of a task type needs this state, because its tasks could not get to a done state without it. Change that workflow first.',
  unknown_state:
    'One of the states no longer exists. Reload the page and try again.',
  invalid_start: 'New tasks have to start in an open state of the workflow.',
  no_done: 'A workflow needs a done state, so that a task can be finished.',
  unreachable_done:
    'The moves have to lead from the start state to a done state.',
  invalid_transition:
    'A move has to join two different states of the workflow. Reload the page and try again.',
  has_tasks:
    'The project still has tasks. Only a project without tasks can be deleted.',
  in_use: 'Tasks use it by now, so it cannot be deleted.',
  state_in_use:
    'Tasks of this type are in a state that you took out. Move them to another state first, or keep the state.',
  not_allowed:
    'The workflow does not allow this move. It may have changed in the meantime.',
  unknown_type:
    'This task type no longer exists. Reload the page and try again.',
  unknown_assignee: 'This account is not active any more. Choose another one.',
  error: 'Something went wrong on the server. Try again later.',
}

/** The only place that turns an error into text for the user. */
export function errorText(error: unknown) {
  if (error instanceof NoAnswerError) {
    return 'The server did not answer. Check your connection and try again.'
  }
  if (error instanceof RefusedError) {
    // A newer backend can send a code that this page does not know yet.
    const text = error.code && (texts[error.code] as string | undefined)
    return text ?? error.message
  }
  return 'Something went wrong. Reload the page and try again.'
}
