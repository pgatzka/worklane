import { request } from '../api/http.ts'
import type { Role, User } from '../auth/api.ts'

/** A new account, or one whose password was reset. */
export type CreatedUser = {
  user: User
  /** Shown once; the backend does not keep it. */
  initialPassword: string
}

// The backend enforces the same rule.
export const USERNAME_MAX_LENGTH = 50
export const USERNAME_PATTERN = /^[a-z0-9._-]{3,50}$/

export function listUsers(): Promise<User[]> {
  return request('/api/users')
}

export function createUser(username: string, role: Role): Promise<CreatedUser> {
  return request('/api/users', { method: 'POST', body: { username, role } })
}

export function resetPassword(id: string): Promise<CreatedUser> {
  return request(`/api/users/${id}/password-reset`, { method: 'POST' })
}

export function setUserActive(id: string, active: boolean): Promise<User> {
  return request(`/api/users/${id}/${active ? 'activate' : 'deactivate'}`, {
    method: 'POST',
  })
}
