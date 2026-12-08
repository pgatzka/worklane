import { csrfToken } from './csrf.ts'
import { NoAnswerError, RefusedError } from './errors.ts'
import { setSessionEnded } from './session.ts'
import type { Problem } from './types.ts'

const TIMEOUT = 15_000

type Options = {
  method?: 'GET' | 'POST' | 'PATCH' | 'PUT' | 'DELETE'
  body?: unknown
  signal?: AbortSignal
}

/** Builds a path and encodes every value in it. */
export function path(parts: TemplateStringsArray, ...values: string[]) {
  return String.raw({ raw: parts }, ...values.map(encodeURIComponent))
}

async function answerOf(
  url: string,
  { method = 'GET', body, signal }: Options,
) {
  const headers: Record<string, string> = { Accept: 'application/json' }
  if (method !== 'GET') {
    headers['X-XSRF-TOKEN'] = csrfToken()
  }
  if (body !== undefined) {
    headers['Content-Type'] = 'application/json'
  }
  const timeout = AbortSignal.timeout(TIMEOUT)
  try {
    const response = await fetch(url, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
      signal: signal ? AbortSignal.any([signal, timeout]) : timeout,
    })
    return { response, text: await response.text() }
  } catch (error) {
    // Whoever aborted the request does not wait for an answer.
    if (signal?.aborted) {
      throw error
    }
    throw new NoAnswerError()
  }
}

function problemOf(text: string): Partial<Problem> {
  try {
    return (JSON.parse(text) as Problem | null) ?? {}
  } catch {
    return {}
  }
}

export async function request<T>(url: string, options: Options = {}) {
  const { response, text } = await answerOf(url, options)
  if (!response.ok) {
    if (response.status === 401) {
      setSessionEnded(true)
    }
    const { code, detail } = problemOf(text)
    throw new RefusedError(response.status, code, detail)
  }
  return (text === '' ? undefined : JSON.parse(text)) as T
}
