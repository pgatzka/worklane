import type { UserRepository } from '../users/repository.ts'
import { hashPassword } from './passwords.ts'

export const ADMIN_USERNAME = 'admin'

/**
 * Creates the first admin account when there is no account at all.
 * Returns whether it created one.
 */
export async function seedAdmin(
  users: UserRepository,
  adminPassword: string | undefined,
): Promise<boolean> {
  if ((await users.count()) > 0) {
    return false
  }
  if (!adminPassword) {
    throw new Error(
      'The database has no account yet. Set ADMIN_PASSWORD in .env to the ' +
        `password of the first account, "${ADMIN_USERNAME}", and start again.`,
    )
  }
  await users.create(
    {
      username: ADMIN_USERNAME,
      passwordHash: await hashPassword(adminPassword),
      role: 'admin',
      mustChangePassword: false,
    },
    null,
  )
  return true
}
