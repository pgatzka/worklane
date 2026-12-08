import { useState } from 'react'
import type { ReactNode } from 'react'
import './ThemePreview.css'
import { useTheme } from './theme/useTheme.ts'

type Status = 'todo' | 'progress' | 'review' | 'done'
type Priority = 'urgent' | 'high' | 'medium' | 'low'

type Task = {
  id: string
  title: string
  status: Status
  priority: Priority
  assignee: string
  due: string
}

const tasks: Task[] = [
  {
    id: 'WL-131',
    title: 'Fix login redirect after password reset',
    status: 'progress',
    priority: 'urgent',
    assignee: 'Maya Chen',
    due: 'Today',
  },
  {
    id: 'WL-128',
    title: 'Write the onboarding guide for new team members',
    status: 'review',
    priority: 'high',
    assignee: 'Jonas Weber',
    due: 'Dec 11',
  },
  {
    id: 'WL-127',
    title: 'Export tasks as CSV',
    status: 'todo',
    priority: 'medium',
    assignee: 'Priya Nair',
    due: 'Dec 15',
  },
  {
    id: 'WL-124',
    title: 'Collect feedback from the pilot group',
    status: 'todo',
    priority: 'low',
    assignee: 'Maya Chen',
    due: 'Dec 18',
  },
  {
    id: 'WL-119',
    title: 'Set up weekly summary email',
    status: 'done',
    priority: 'medium',
    assignee: 'Jonas Weber',
    due: 'Dec 4',
  },
  {
    id: 'WL-116',
    title: 'Agree on task statuses',
    status: 'done',
    priority: 'high',
    assignee: 'Priya Nair',
    due: 'Dec 2',
  },
]

const statusLabel: Record<Status, string> = {
  todo: 'To do',
  progress: 'In progress',
  review: 'In review',
  done: 'Done',
}

const statusBadge: Record<Status, string> = {
  todo: 'badge',
  progress: 'badge badge-primary',
  review: 'badge badge-warning',
  done: 'badge badge-success',
}

const priorityLabel: Record<Priority, string> = {
  urgent: 'Urgent',
  high: 'High',
  medium: 'Medium',
  low: 'Low',
}

const priorityBars: Record<Priority, number> = {
  urgent: 3,
  high: 3,
  medium: 2,
  low: 1,
}

const surfaceTokens = ['--bg-dark', '--bg', '--bg-light', '--bg-hover']
const lineTokens = ['--border-muted', '--border']
const textTokens = ['--text', '--text-muted']
const colorTokens = ['--primary', '--success', '--warning', '--danger']

const typeScale = [
  { token: '--text-2xl', sample: 'Page title', weight: 600 },
  { token: '--text-xl', sample: 'Section heading', weight: 600 },
  { token: '--text-lg', sample: 'Card heading', weight: 600 },
  { token: '--text-base', sample: 'Body text and controls', weight: 400 },
  { token: '--text-sm', sample: 'Labels, hints and metadata', weight: 400 },
]

type Filter = 'all' | 'open' | 'done'

const filters: { value: Filter; label: string }[] = [
  { value: 'all', label: 'All' },
  { value: 'open', label: 'Open' },
  { value: 'done', label: 'Done' },
]

const boardColumns: Status[] = ['todo', 'progress', 'done']

function initials(name: string) {
  return name
    .split(' ')
    .map((part) => part[0])
    .join('')
}

function Avatar({ name }: { name: string }) {
  return (
    <span className="avatar" title={name} aria-hidden="true">
      {initials(name)}
    </span>
  )
}

function PriorityMark({ priority }: { priority: Priority }) {
  const filled = priorityBars[priority]

  return (
    <span className={`priority priority-${priority}`}>
      <svg viewBox="0 0 14 12" width="14" height="12" aria-hidden="true">
        {[0, 1, 2].map((bar) => (
          <rect
            key={bar}
            x={bar * 5}
            y={8 - bar * 4}
            width="3"
            height={4 + bar * 4}
            rx="1"
            opacity={bar < filled ? 1 : 0.25}
          />
        ))}
      </svg>
      {priorityLabel[priority]}
    </span>
  )
}

function Section({
  title,
  description,
  children,
}: {
  title: string
  description: string
  children: ReactNode
}) {
  return (
    <section className="preview-section">
      <header className="preview-section-header">
        <h2>{title}</h2>
        <p className="muted">{description}</p>
      </header>
      {children}
    </section>
  )
}

function Swatches({ tokens }: { tokens: string[] }) {
  return (
    <ul className="swatches">
      {tokens.map((token) => (
        <li key={token}>
          <span className="swatch" style={{ background: `var(${token})` }} />
          <code>{token}</code>
        </li>
      ))}
    </ul>
  )
}

function TaskTable() {
  const [filter, setFilter] = useState<Filter>('all')

  const visible = tasks.filter((task) => {
    if (filter === 'all') return true
    return filter === 'done' ? task.status === 'done' : task.status !== 'done'
  })

  return (
    <div className="card preview-flush">
      <div className="preview-toolbar">
        <div className="segmented" role="group" aria-label="Filter tasks">
          {filters.map(({ value, label }) => (
            <button
              key={value}
              type="button"
              aria-pressed={filter === value}
              onClick={() => setFilter(value)}
            >
              {label}
            </button>
          ))}
        </div>
        <button type="button" className="btn btn-primary">
          New task
        </button>
      </div>
      <div className="table-wrap">
        <table className="table">
          <thead>
            <tr>
              <th>ID</th>
              <th>Task</th>
              <th>Status</th>
              <th>Priority</th>
              <th>Assignee</th>
              <th className="num">Due</th>
            </tr>
          </thead>
          <tbody>
            {visible.map((task) => (
              <tr key={task.id}>
                <td className="mono muted">{task.id}</td>
                <td className="preview-task-title">{task.title}</td>
                <td>
                  <span className={statusBadge[task.status]}>
                    {statusLabel[task.status]}
                  </span>
                </td>
                <td>
                  <PriorityMark priority={task.priority} />
                </td>
                <td>
                  <span className="preview-person">
                    <Avatar name={task.assignee} />
                    {task.assignee}
                  </span>
                </td>
                <td className="num muted">{task.due}</td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
    </div>
  )
}

function Board() {
  return (
    <div className="board">
      {boardColumns.map((status) => {
        const columnTasks = tasks.filter((task) => task.status === status)

        return (
          <div key={status} className="board-column">
            <h3 className="board-column-title">
              {statusLabel[status]}
              <span className="muted">{columnTasks.length}</span>
            </h3>
            {columnTasks.map((task) => (
              <article key={task.id} className="card card-raised board-card">
                <p className="preview-task-title">{task.title}</p>
                <div className="board-card-meta">
                  <span className="mono muted">{task.id}</span>
                  <PriorityMark priority={task.priority} />
                  <Avatar name={task.assignee} />
                </div>
              </article>
            ))}
          </div>
        )
      })}
    </div>
  )
}

function ThemePreview() {
  const [theme, setTheme] = useTheme()
  const [notify, setNotify] = useState(true)

  return (
    <div className="preview">
      <header className="preview-header">
        <div>
          <p className="preview-brand mono">worklane</p>
          <h1>Theme preview</h1>
          <p className="muted">
            Every token and component of the theme, shown with examples from a
            task tracker.
          </p>
        </div>
        <div className="segmented" role="group" aria-label="Color theme">
          <button
            type="button"
            aria-pressed={theme === 'dark'}
            onClick={() => setTheme('dark')}
          >
            Dark
          </button>
          <button
            type="button"
            aria-pressed={theme === 'light'}
            onClick={() => setTheme('light')}
          >
            Light
          </button>
        </div>
      </header>

      <Section
        title="Color"
        description="Three surface shades create depth. The accent is reserved for the primary action and whatever is switched on."
      >
        <div className="preview-grid">
          <div className="card">
            <h3>Surfaces</h3>
            <Swatches tokens={surfaceTokens} />
          </div>
          <div className="card">
            <h3>Text and lines</h3>
            <Swatches tokens={[...textTokens, ...lineTokens]} />
          </div>
          <div className="card">
            <h3>Accent and states</h3>
            <Swatches tokens={colorTokens} />
          </div>
        </div>
      </Section>

      <Section
        title="Typography"
        description="Geist for the interface, Geist Mono for IDs, code and numbers that line up."
      >
        <div className="preview-grid preview-grid-wide">
          <div className="card type-scale">
            {typeScale.map(({ token, sample, weight }) => (
              <div key={token} className="type-row">
                <span style={{ fontSize: `var(${token})`, fontWeight: weight }}>
                  {sample}
                </span>
                <code>{token}</code>
              </div>
            ))}
          </div>
          <div className="card preview-stack">
            <p>
              Assign a task with <kbd>A</kbd>, change its status with{' '}
              <kbd>S</kbd>, or read the <a href="#shortcuts">shortcut list</a>.
            </p>
            <p className="muted">
              Muted text carries everything that is not the main point:
              descriptions, hints and timestamps.
            </p>
            <p className="mono">WL-131 · 2026-12-08 14:32 · 0123456789</p>
            <p>
              Inline code looks like <code>status: done</code>.
            </p>
          </div>
        </div>
      </Section>

      <Section
        title="Overview numbers"
        description="A value is the largest element, its comparison stays muted."
      >
        <div className="preview-grid">
          <div className="card stat">
            <p className="muted">Open tasks</p>
            <p className="stat-value">24</p>
            <p className="muted">3 fewer than last week</p>
          </div>
          <div className="card stat">
            <p className="muted">Done this week</p>
            <p className="stat-value">12</p>
            <p className="muted">4 more than last week</p>
          </div>
          <div className="card stat">
            <p className="muted">Overdue</p>
            <p className="stat-value stat-value-danger">2</p>
            <p className="muted">Oldest is 3 days late</p>
          </div>
        </div>
      </Section>

      <Section
        title="Task list"
        description="Rows for comparing tasks. Hover a row, and switch the filter."
      >
        <TaskTable />
      </Section>

      <Section
        title="Board"
        description="Raised cards on a lower column surface."
      >
        <Board />
      </Section>

      <Section
        title="Status and priority"
        description="Status uses color because people know the code. Priority uses bars, and color only for urgent."
      >
        <div className="card preview-stack">
          <div className="preview-row">
            {(Object.keys(statusLabel) as Status[]).map((status) => (
              <span key={status} className={statusBadge[status]}>
                {statusLabel[status]}
              </span>
            ))}
            <span className="badge badge-danger">Overdue</span>
          </div>
          <div className="preview-row">
            {(Object.keys(priorityLabel) as Priority[]).map((priority) => (
              <PriorityMark key={priority} priority={priority} />
            ))}
          </div>
        </div>
      </Section>

      <Section
        title="Buttons"
        description="One primary action per view. Everything else is neutral."
      >
        <div className="card preview-row">
          <button type="button" className="btn btn-primary">
            Create task
          </button>
          <button type="button" className="btn btn-secondary">
            Assign
          </button>
          <button type="button" className="btn btn-ghost">
            Cancel
          </button>
          <button type="button" className="btn btn-danger">
            Delete task
          </button>
          <button type="button" className="btn btn-primary" disabled>
            Disabled
          </button>
          <button
            type="button"
            className="btn btn-secondary btn-icon"
            aria-label="More actions"
          >
            <svg viewBox="0 0 16 16" width="16" height="16" aria-hidden="true">
              <circle cx="3" cy="8" r="1.5" fill="currentColor" />
              <circle cx="8" cy="8" r="1.5" fill="currentColor" />
              <circle cx="13" cy="8" r="1.5" fill="currentColor" />
            </svg>
          </button>
        </div>
      </Section>

      <Section
        title="Form controls"
        description="Inputs are sunken wells. Tab through them to see the focus ring."
      >
        <form
          className="card preview-form"
          onSubmit={(event) => event.preventDefault()}
        >
          <label className="field">
            <span className="field-label">Title</span>
            <input className="input" placeholder="What needs to be done?" />
          </label>
          <label className="field">
            <span className="field-label">Status</span>
            <select className="input" defaultValue="todo">
              {(Object.keys(statusLabel) as Status[]).map((status) => (
                <option key={status} value={status}>
                  {statusLabel[status]}
                </option>
              ))}
            </select>
          </label>
          <label className="field">
            <span className="field-label">Due date</span>
            <input
              className="input"
              defaultValue="yesterday"
              aria-invalid="true"
              aria-describedby="due-error"
            />
            <span id="due-error" className="field-error">
              Enter a date such as 2026-12-15.
            </span>
          </label>
          <label className="field">
            <span className="field-label">Assignee</span>
            <input className="input" defaultValue="Maya Chen" disabled />
            <span className="field-hint">
              Only the project owner can reassign.
            </span>
          </label>
          <label className="field preview-form-full">
            <span className="field-label">Description</span>
            <textarea
              className="input"
              placeholder="Add the details someone else needs to pick this up."
            />
          </label>
          <div className="preview-row preview-form-full">
            <label className="check">
              <input type="checkbox" defaultChecked />
              Add to current week
            </label>
            <label className="check">
              <input
                type="checkbox"
                role="switch"
                className="switch"
                checked={notify}
                onChange={(event) => setNotify(event.target.checked)}
              />
              Notify the assignee
            </label>
          </div>
        </form>
      </Section>

      <Section
        title="States and feedback"
        description="What the app shows when there is nothing, when it waits and when something goes wrong."
      >
        <div className="preview-grid preview-grid-wide">
          <div className="empty">
            <h3>No tasks yet</h3>
            <p>
              Tasks you create or get assigned show up here. Start with the
              first thing on your mind.
            </p>
            <button type="button" className="btn btn-primary">
              Create your first task
            </button>
          </div>
          <div className="card preview-stack">
            <div className="preview-progress-label">
              <span>This week</span>
              <span className="muted">12 of 18 tasks done</span>
            </div>
            <div
              className="progress"
              role="progressbar"
              aria-label="Tasks done this week"
              aria-valuemin={0}
              aria-valuemax={18}
              aria-valuenow={12}
            >
              <div className="progress-fill" style={{ width: '66.7%' }} />
            </div>
            <p className="muted">Loading tasks…</p>
            <div className="preview-stack" aria-hidden="true">
              <div className="skeleton" style={{ height: '1rem' }} />
              <div
                className="skeleton"
                style={{ height: '1rem', width: '80%' }}
              />
              <div
                className="skeleton"
                style={{ height: '1rem', width: '55%' }}
              />
            </div>
          </div>
          <div className="preview-stack">
            <div className="alert alert-success" role="status">
              <span className="alert-title">Task created</span>
              <span className="muted">WL-132 was added to To do.</span>
            </div>
            <div className="alert alert-warning">
              <span className="alert-title">2 tasks are overdue</span>
              <span className="muted">The oldest was due on Dec 5.</span>
            </div>
            <div className="alert alert-danger">
              <span className="alert-title">Could not save the task</span>
              <span className="muted">
                Check your connection and try again. Your text is kept.
              </span>
            </div>
          </div>
          <div className="empty">
            <h3>No tasks match “onbording”</h3>
            <p>Did you mean “onboarding”? You can also clear the filters.</p>
            <button type="button" className="btn btn-secondary">
              Clear filters
            </button>
          </div>
        </div>
      </Section>
    </div>
  )
}

export default ThemePreview
