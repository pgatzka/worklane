import { and, eq, gt, lte, ne } from 'drizzle-orm'
import type { Database } from '../db/client.ts'
import { sessions, users } from '../db/schema.ts'
import type { User } from '../users/repository.ts'

export type NewSession = {
  tokenHash: string
  userId: string
  expiresAt: Date
}

export type SessionRepository = {
  create(session: NewSession): Promise<void>
  /** The active user of a session that has not expired at `now`. */
  findUser(tokenHash: string, now: Date): Promise<User | undefined>
  delete(tokenHash: string): Promise<void>
  /** Signs the user out everywhere except in the session given. */
  deleteOthersOfUser(userId: string, keepTokenHash: string): Promise<void>
  /** Signs the user out everywhere. */
  deleteAllOfUser(userId: string): Promise<void>
  deleteExpired(now: Date): Promise<void>
}

export function createSessionRepository(db: Database): SessionRepository {
  return {
    async create(session) {
      await db.insert(sessions).values({
        ...session,
        createdBy: session.userId,
        updatedBy: session.userId,
      })
    },

    async findUser(tokenHash, now) {
      const [row] = await db
        .select({ user: users })
        .from(sessions)
        .innerJoin(users, eq(sessions.userId, users.id))
        .where(
          and(
            eq(sessions.tokenHash, tokenHash),
            gt(sessions.expiresAt, now),
            eq(users.active, true),
          ),
        )
      return row?.user
    },

    async delete(tokenHash) {
      await db.delete(sessions).where(eq(sessions.tokenHash, tokenHash))
    },

    async deleteOthersOfUser(userId, keepTokenHash) {
      await db
        .delete(sessions)
        .where(
          and(
            eq(sessions.userId, userId),
            ne(sessions.tokenHash, keepTokenHash),
          ),
        )
    },

    async deleteAllOfUser(userId) {
      await db.delete(sessions).where(eq(sessions.userId, userId))
    },

    async deleteExpired(now) {
      await db.delete(sessions).where(lte(sessions.expiresAt, now))
    },
  }
}
