import { sql } from 'drizzle-orm'
import {
  boolean,
  check,
  foreignKey,
  index,
  integer,
  pgTable,
  text,
  timestamp,
  unique,
  uniqueIndex,
  uuid,
} from 'drizzle-orm/pg-core'
import type { AnyPgColumn } from 'drizzle-orm/pg-core'

export const TITLE_MAX_LENGTH = 200
export const DESCRIPTION_MAX_LENGTH = 5000
// For what a task type, a task state or a transition is for.
export const NOTE_MAX_LENGTH = 500
export const PROJECT_NAME_MAX_LENGTH = 100
export const PROJECT_KEY_MAX_LENGTH = 5
// Uppercase letters and digits only.
export const PROJECT_KEY_PATTERN = '^[A-Z0-9]+$'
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
export const TASK_TYPE_NAME_MAX_LENGTH = 50
// What a task type can have as its icon. The frontend draws them, in
// frontend/src/taskTypes/TaskTypeIcon.tsx; keep the two lists the same.
export const TASK_TYPE_ICONS = [
  'square-check',
  'bug',
  'bookmark',
  'lightbulb',
  'zap',
  'flag',
  'star',
  'wrench',
  'file-text',
  'rocket',
  'flask-conical',
  'sparkles',
] as const
// The same colors as the icons of the accounts.
export const TASK_TYPE_COLORS = AVATAR_COLORS
export const TASK_STATE_NAME_MAX_LENGTH = 50
// What a task state can stand for. Every state of a project is mapped to
// one of these, in this order from not started to finished.
export const TASK_STATE_TYPES = ['open', 'in_progress', 'done'] as const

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

export const projects = pgTable(
  'projects',
  {
    ...baseColumns,
    // Short code that stands for the project, such as WEB.
    key: text().notNull().unique('projects_key_unique'),
    name: text().notNull(),
    description: text().notNull().default(''),
    // The number of the task that was created last in the project. It only
    // goes up, so the number of a deleted task is never given again.
    taskCounter: integer('task_counter').notNull().default(0),
  },
  (table) => [
    // Names that differ only in upper and lower case count as the same.
    uniqueIndex('projects_name_unique').on(sql`lower(${table.name})`),
    // The API validates the same limits; these hold for every other writer.
    check(
      'projects_key_format',
      sql`${table.key} ~ ${sql.raw(`'${PROJECT_KEY_PATTERN}'`)} and char_length(${table.key}) <= ${sql.raw(String(PROJECT_KEY_MAX_LENGTH))}`,
    ),
    check(
      'projects_name_length',
      sql`char_length(${table.name}) between 1 and ${sql.raw(String(PROJECT_NAME_MAX_LENGTH))}`,
    ),
    check(
      'projects_description_length',
      sql`char_length(${table.description}) <= ${sql.raw(String(DESCRIPTION_MAX_LENGTH))}`,
    ),
  ],
)

// A row means that the user has marked the project as a favorite.
export const projectFavorites = pgTable(
  'project_favorites',
  {
    ...baseColumns,
    userId: uuid('user_id')
      .notNull()
      .references(() => users.id, { onDelete: 'cascade' }),
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
  },
  (table) => [
    // Also the index for "the favorites of this user".
    unique('project_favorites_user_project').on(table.userId, table.projectId),
  ],
)

// The kinds of task a project has, such as Task or Bug.
export const taskTypes = pgTable(
  'task_types',
  {
    ...baseColumns,
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    // What the type is for; empty for none.
    description: text().notNull().default(''),
    color: text({ enum: TASK_TYPE_COLORS }).notNull(),
    icon: text({ enum: TASK_TYPE_ICONS }).notNull(),
  },
  (table) => [
    // Within a project, names that differ only in case count as the same.
    // Also the index for "the types of this project".
    uniqueIndex('task_types_project_name_unique').on(
      table.projectId,
      sql`lower(${table.name})`,
    ),
    // The API validates the same rules; these hold for every other writer.
    check(
      'task_types_name_length',
      sql`char_length(${table.name}) between 1 and ${sql.raw(String(TASK_TYPE_NAME_MAX_LENGTH))}`,
    ),
    check(
      'task_types_description_length',
      sql`char_length(${table.description}) <= ${sql.raw(String(NOTE_MAX_LENGTH))}`,
    ),
    check(
      'task_types_color',
      sql`${table.color} in (${quotedList(TASK_TYPE_COLORS)})`,
    ),
    check(
      'task_types_icon',
      sql`${table.icon} in (${quotedList(TASK_TYPE_ICONS)})`,
    ),
  ],
)

// The states a task of a project can be in, such as Open or In review.
// Which of them a task of one type can be in, and how it moves between
// them, is the workflow of the type; see workflowStates. The API keeps one
// more rule that a constraint cannot: every project has at least one state
// of the type open and one of the type done.
export const taskStates = pgTable(
  'task_states',
  {
    ...baseColumns,
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id, { onDelete: 'cascade' }),
    name: text().notNull(),
    // What the state means; empty for none.
    description: text().notNull().default(''),
    type: text({ enum: TASK_STATE_TYPES }).notNull(),
  },
  (table) => [
    // Within a project, names that differ only in case count as the same.
    // Also the index for "the states of this project".
    uniqueIndex('task_states_project_name_unique').on(
      table.projectId,
      sql`lower(${table.name})`,
    ),
    // The API validates the same rules; these hold for every other writer.
    check(
      'task_states_name_length',
      sql`char_length(${table.name}) between 1 and ${sql.raw(String(TASK_STATE_NAME_MAX_LENGTH))}`,
    ),
    check(
      'task_states_description_length',
      sql`char_length(${table.description}) <= ${sql.raw(String(NOTE_MAX_LENGTH))}`,
    ),
    check(
      'task_states_type',
      sql`${table.type} in (${quotedList(TASK_STATE_TYPES)})`,
    ),
  ],
)

// The workflow of a task type: the states a task of the type can be in.
// The API keeps the rules that a constraint cannot: the states are of the
// project of the type, the start state is of the type open, and one state
// is of the type done.
export const workflowStates = pgTable(
  'workflow_states',
  {
    ...baseColumns,
    typeId: uuid('type_id')
      .notNull()
      .references(() => taskTypes.id, { onDelete: 'cascade' }),
    stateId: uuid('state_id')
      .notNull()
      .references(() => taskStates.id, { onDelete: 'cascade' }),
    // true: new tasks of the type get this state.
    isStart: boolean('is_start').notNull().default(false),
  },
  (table) => [
    // Also the index for "the workflow of this type", and what the foreign
    // keys of workflowTransitions and tasks point at.
    unique('workflow_states_type_state').on(table.typeId, table.stateId),
    index('workflow_states_state_id').on(table.stateId),
    // A workflow has no more than one start state.
    uniqueIndex('workflow_states_type_start_unique')
      .on(table.typeId)
      .where(sql`${table.isStart}`),
  ],
)

// The moves a workflow allows: a task of the type can go from one state
// straight to the other. Both are states of the workflow, and a transition
// goes when one of them leaves the workflow.
export const workflowTransitions = pgTable(
  'workflow_transitions',
  {
    ...baseColumns,
    typeId: uuid('type_id').notNull(),
    fromStateId: uuid('from_state_id').notNull(),
    toStateId: uuid('to_state_id').notNull(),
    // When to make the move; empty for none.
    description: text().notNull().default(''),
  },
  (table) => [
    foreignKey({
      name: 'workflow_transitions_from_state',
      columns: [table.typeId, table.fromStateId],
      foreignColumns: [workflowStates.typeId, workflowStates.stateId],
    }).onDelete('cascade'),
    foreignKey({
      name: 'workflow_transitions_to_state',
      columns: [table.typeId, table.toStateId],
      foreignColumns: [workflowStates.typeId, workflowStates.stateId],
    }).onDelete('cascade'),
    // Also the index for "the transitions of this workflow".
    unique('workflow_transitions_type_from_to').on(
      table.typeId,
      table.fromStateId,
      table.toStateId,
    ),
    index('workflow_transitions_type_to').on(table.typeId, table.toStateId),
    check(
      'workflow_transitions_two_states',
      sql`${table.fromStateId} <> ${table.toStateId}`,
    ),
    // The API validates the same limit; this holds for every other writer.
    check(
      'workflow_transitions_description_length',
      sql`char_length(${table.description}) <= ${sql.raw(String(NOTE_MAX_LENGTH))}`,
    ),
  ],
)

export const tasks = pgTable(
  'tasks',
  {
    ...baseColumns,
    projectId: uuid('project_id')
      .notNull()
      .references(() => projects.id),
    // A type of the same project; the API checks that. A type that tasks
    // use cannot be deleted.
    typeId: uuid('type_id')
      .notNull()
      .references(() => taskTypes.id),
    // A state of the workflow of the type, see the foreign key below. A
    // state that tasks are in cannot be deleted or leave the workflow.
    stateId: uuid('state_id')
      .notNull()
      .references(() => taskStates.id),
    // The key of the project, a hyphen and the number of the task in the
    // project, such as WEB-12. Set when the task is created, never changed.
    key: text().notNull().unique('tasks_key_unique'),
    title: text().notNull(),
    description: text().notNull().default(''),
    // The user who is to do the task. NULL: nobody, as for a new task.
    assigneeId: uuid('assignee_id').references(() => users.id),
  },
  (table) => [
    index('tasks_project_id').on(table.projectId),
    index('tasks_assignee_id').on(table.assigneeId),
    index('tasks_type_id').on(table.typeId),
    index('tasks_state_id').on(table.stateId),
    foreignKey({
      name: 'tasks_workflow_state',
      columns: [table.typeId, table.stateId],
      foreignColumns: [workflowStates.typeId, workflowStates.stateId],
    }),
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
