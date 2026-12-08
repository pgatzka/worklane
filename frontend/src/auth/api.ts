import { ApiError, request } from '../api/http.ts'

export type Role = 'admin' | 'user'

export type User = {
  id: string
  username: string
  role: Role
  mustChangePassword: boolean
  /** false: the account cannot sign in. */
  active: boolean
  createdAt: string
}

// The backend enforces the same limits.
export const PASSWORD_MIN_LENGTH = 8
export const PASSWORD_MAX_LENGTH = 200

/** The signed-in account, or null when nobody is signed in. */
export async function getCurrentUser(): Promise<User | null> {
  try {
    return await request<User>('/api/auth/me')
  } catch (error) {
    if (error instanceof ApiError && error.status === 401) {
      return null
    }
    throw error
  }
}

export function signIn(username: string, password: string): Promise<User> {
  return request('/api/auth/login', {
    method: 'POST',
    body: { username, password },
  })
}

export function signOut(): Promise<void> {
  return request('/api/auth/logout', { method: 'POST' })
}

export function changePassword(
  currentPassword: string,
  newPassword: string,
): Promise<User> {
  return request('/api/auth/password', {
    method: 'POST',
    body: { currentPassword, newPassword },
  })
}
