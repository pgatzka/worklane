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
