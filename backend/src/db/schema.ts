import { sql } from 'drizzle-orm'
import { check, pgTable, text, timestamp, uuid } from 'drizzle-orm/pg-core'

export const TITLE_MAX_LENGTH = 200
export const DESCRIPTION_MAX_LENGTH = 5000

// The schema is the source of truth for the migrations in ../../drizzle.
// After changing it, run `npm run db:generate` and commit the new files.
export const tasks = pgTable(
  'tasks',
  {
    id: uuid().primaryKey().defaultRandom(),
    title: text().notNull(),
    description: text().notNull().default(''),
    createdAt: timestamp('created_at', { withTimezone: true })
      .notNull()
      .defaultNow(),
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
