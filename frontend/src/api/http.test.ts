import { afterEach, beforeEach, expect, test, vi } from 'vitest'
import { mockBackend, noAnswer, refusal } from '../testing.tsx'
import { errorText, NoAnswerError, RefusedError } from './errors.ts'
import { path, request } from './http.ts'

beforeEach(() => {
  document.cookie = 'other=1'
  document.cookie = 'XSRF-TOKEN=token-1'
})

afterEach(() => {
  document.cookie = 'XSRF-TOKEN=; max-age=0'
})

function headersOfLastCall() {
  return vi.mocked(fetch).mock.lastCall?.[1]?.headers as Record<string, string>
}

test('sends the CSRF token with a write only', async () => {
  mockBackend({ 'GET /api/a': 1, 'POST /api/a': undefined })

  expect(await request('/api/a')).toBe(1)
  expect(headersOfLastCall()).not.toHaveProperty('X-XSRF-TOKEN')

  expect(await request('/api/a', { method: 'POST', body: {} })).toBeUndefined()
  expect(headersOfLastCall()).toMatchObject({
    'X-XSRF-TOKEN': 'token-1',
    'Content-Type': 'application/json',
  })
})

test('encodes the values of a path', () => {
  expect(path`/api/a/${'x/../y?'}/b`).toBe('/api/a/x%2F..%2Fy%3F/b')
})

test('only a missing answer is a connection problem', async () => {
  mockBackend({
    'GET /api/silent': noAnswer,
    'GET /api/refused': refusal(404, 'not_found'),
    'GET /api/proxy': new Response('<h1>Bad gateway</h1>', { status: 502 }),
  })

  const silent = await request('/api/silent').catch((error: unknown) => error)
  expect(silent).toBeInstanceOf(NoAnswerError)
  expect(errorText(silent)).toContain('Check your connection')

  const refused = await request('/api/refused').catch((error: unknown) => error)
  expect(refused).toBeInstanceOf(RefusedError)
  expect(errorText(refused)).toContain('no longer exists')

  const proxy = await request('/api/proxy').catch((error: unknown) => error)
  expect(errorText(proxy)).toBe('The server answered with status 502.')
})

test('gives up when the server does not answer in time', async () => {
  const timeout = new AbortController()
  vi.spyOn(AbortSignal, 'timeout').mockReturnValueOnce(timeout.signal)
  vi.stubGlobal(
    'fetch',
    (_: string, { signal }: RequestInit) =>
      new Promise((_resolve, reject) => {
        signal?.addEventListener('abort', () => reject(new Error('aborted')))
      }),
  )

  const answer = request('/api/slow')
  timeout.abort()

  await expect(answer).rejects.toBeInstanceOf(NoAnswerError)
})

test('shows the text of a code it does not know', () => {
  const error = new RefusedError(409, 'brand_new' as never, 'A new rule.')
  expect(errorText(error)).toBe('A new rule.')
})
