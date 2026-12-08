import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  index,
  pgTable,
  text,
  timestamp,
  uuid,
} from 'drizzle-orm/pg-core'
import type { AnyPgColumn } from 'drizzle-orm/pg-core'

export const TITLE_MAX_LENGTH = 200
export const DESCRIPTION_MAX_LENGTH = 5000
export const USERNAME_MIN_LENGTH = 3
export const USERNAME_MAX_LENGTH = 50
export const ROLES = ['admin', 'user'] as const
// What an account can choose as its icon. The frontend draws them, in
// frontend/src/profile/avatar.ts; keep the two lists the same.
export const AVATAR_ICONS = [
  'user',
  'smile',
  'cat',
  'dog',
  'bird',
  'rocket',
  'star',
  'heart',
  'leaf',
  'coffee',
  'ghost',
  'zap',
] as const
export const AVATAR_COLORS = [
  'blue',
  'teal',
  'green',
  'amber',
  'red',
  'purple',
] as const

function quotedList(values: readonly string[]) {
  return sql.raw(values.map((value) => `'${value}'`).join(', '))
}

// Every table has these five columns; spread them into each new table.
// created_by and updated_by are NULL when no user did it, for example
// for the admin account that is created at the first start.
const baseColumns = {
  id: uuid().primaryKey().defaultRandom(),
  createdAt: timestamp('created_at', { withTimezone: true })
    .notNull()
    .defaultNow(),
  createdBy: uuid('created_by').references((): AnyPgColumn => users.id),
  updatedAt: timestamp('updated_at', { withTimezone: true })
    .notNull()
    .defaultNow()
    .$onUpdate(() => new Date()),
  updatedBy: uuid('updated_by').references((): AnyPgColumn => users.id),
}

// The schema is the source of truth for the migrations in ../../drizzle.
// After changing it, run `npm run db:generate` and commit the new files.
export const users = pgTable(
  'users',
  {
    ...baseColumns,
    username: text().notNull().unique(),
    passwordHash: text('password_hash').notNull(),
    role: text({ enum: ROLES }).notNull(),
    mustChangePassword: boolean('must_change_password').notNull(),
    // false: the account exists but cannot sign in.
    active: boolean().notNull().default(true),
    avatarIcon: text('avatar_icon', { enum: AVATAR_ICONS })
      .notNull()
      .default('user'),
    avatarColor: text('avatar_color', { enum: AVATAR_COLORS })
      .notNull()
      .default('blue'),
  },
  (table) => [
    // The API validates the same rules; these hold for every other writer.
    check(
      'users_username_format',
      sql`${table.username} ~ '^[a-z0-9._-]+$' and char_length(${table.username}) between ${sql.raw(String(USERNAME_MIN_LENGTH))} and ${sql.raw(String(USERNAME_MAX_LENGTH))}`,
    ),
    check('users_role', sql`${table.role} in ('admin', 'user')`),
    check(
      'users_avatar_icon',
      sql`${table.avatarIcon} in (${quotedList(AVATAR_ICONS)})`,
    ),
    check(
      'users_avatar_color',
      sql`${table.avatarColor} in (${quotedList(AVATAR_COLORS)})`,
    ),
  ],
)

export const sessions = pgTable(
  'sessions',
  {
    ...baseColumns,
    // SHA-256 of the token in the cookie, so a copy of this table does
    // not let anyone sign in.
    tokenHash: text('token_hash').notNull().unique(),
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    expiresAt: timestamp('expires_at', { withTimezone: true }).notNull(),
  },
  (table) => [index('sessions_user_id').on(table.userId)],
)

export const tasks = pgTable(
  'tasks',
  {
    ...baseColumns,
    title: text().notNull(),
    description: text().notNull().default(''),
  },
  (table) => [
    // The API validates the same limits; these hold for every other writer.
    check(
      'tasks_title_length',
      sql`char_length(${table.title}) between 1 and ${sql.raw(String(TITLE_MAX_LENGTH))}`,
    ),
    check(
      'tasks_description_length',
      sql`char_length(${table.description}) <= ${sql.raw(String(DESCRIPTION_MAX_LENGTH))}`,
    ),
  ],
)
