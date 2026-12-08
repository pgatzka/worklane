import { asc, count, eq } from 'drizzle-orm'
import type { PgUpdateSetSource } from 'drizzle-orm/pg-core'
import type { Database } from '../db/client.ts'
import { violatedUniqueConstraint } from '../db/errors.ts'
import { users } from '../db/schema.ts'

export type User = typeof users.$inferSelect
export type Role = User['role']
export type Avatar = Pick<User, 'avatarIcon' | 'avatarColor'>

export type NewUser = Pick<
  User,
  'username' | 'passwordHash' | 'role' | 'mustChangePassword'
>

export class UsernameTakenError extends Error {}

// actorId is the user who makes the change, or null for the system.
export type UserRepository = {
  count(): Promise<number>
  list(): Promise<User[]>
  /** Returns undefined when there is no such account. */
  find(id: string): Promise<User | undefined>
  findByUsername(username: string): Promise<User | undefined>
  /** Throws UsernameTakenError when the username exists. */
  create(user: NewUser, actorId: string | null): Promise<User>
  /**
   * Stores the hash. mustChangePassword says whether it is an initial
   * password that the account has to replace at the next sign-in.
   * Returns undefined when there is no such account.
   */
  setPassword(
    id: string,
    passwordHash: string,
    mustChangePassword: boolean,
    actorId: string,
  ): Promise<User | undefined>
  /** Returns undefined when there is no such account. */
  setActive(
    id: string,
    active: boolean,
    actorId: string,
  ): Promise<User | undefined>
  /** Returns undefined when there is no such account. */
  setAvatar(
    id: string,
    avatar: Avatar,
    actorId: string,
  ): Promise<User | undefined>
}

export function createUserRepository(db: Database): UserRepository {
  async function update(
    id: string,
    changes: PgUpdateSetSource<typeof users>,
    actorId: string,
  ) {
    const [updated] = await db
      .update(users)
      .set({ ...changes, updatedBy: actorId })
      .where(eq(users.id, id))
      .returning()
    return updated as User | undefined
  }

  return {
    async count() {
      const [row] = await db.select({ value: count() }).from(users)
      return row.value
    },

    list() {
      return db.select().from(users).orderBy(asc(users.username))
    },

    async find(id) {
      const [user] = await db.select().from(users).where(eq(users.id, id))
      return user
    },

    async findByUsername(username) {
      const [user] = await db
        .select()
        .from(users)
        .where(eq(users.username, username))
      return user
    },

    async create(user, actorId) {
      try {
        const [created] = await db
          .insert(users)
          .values({ ...user, createdBy: actorId, updatedBy: actorId })
          .returning()
        return created
      } catch (error) {
        if (violatedUniqueConstraint(error) !== undefined) {
          throw new UsernameTakenError(user.username, { cause: error })
        }
        throw error
      }
    },

    setPassword(id, passwordHash, mustChangePassword, actorId) {
      return update(id, { passwordHash, mustChangePassword }, actorId)
    },

    setActive(id, active, actorId) {
      return update(id, { active }, actorId)
    },

    setAvatar(id, { avatarIcon, avatarColor }, actorId) {
      return update(id, { avatarIcon, avatarColor }, actorId)
    },
  }
}
