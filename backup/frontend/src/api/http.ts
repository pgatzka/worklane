export class ApiError extends Error {
  status: number
  /** Machine-readable reason from the backend, when it sent one. */
  code: string | undefined

  constructor(status: number, code?: string) {
    super(`Request failed with status ${status}`)
    this.status = status
    this.code = code
  }
}

let signedOutHandler = () => {}

/** Called whenever the backend answers that nobody is signed in. */
export function onSignedOut(handler: () => void) {
  signedOutHandler = handler
}

export async function request<T>(
  url: string,
  options?: { method: 'POST' | 'PATCH' | 'PUT' | 'DELETE'; body?: unknown },
): Promise<T> {
  // The session cookie is sent along because the API is on the same origin.
  const response = await (options
    ? fetch(url, {
        method: options.method,
        headers:
          options.body === undefined
            ? undefined
            : { 'Content-Type': 'application/json' },
        body:
          options.body === undefined ? undefined : JSON.stringify(options.body),
      })
    : fetch(url))

  if (!response.ok) {
    if (response.status === 401) {
      signedOutHandler()
    }
    const details = (await response.json().catch(() => null)) as {
      code?: string
    } | null
    throw new ApiError(response.status, details?.code)
  }
  if (response.status === 204) {
    return undefined as T
  }
  return (await response.json()) as T
}
