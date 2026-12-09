import { Pencil, Plus, Trash2 } from 'lucide-react'
import { useId, useState } from 'react'
import type { ReactNode } from 'react'
import { flushSync } from 'react-dom'
import ConfirmDialog from './ConfirmDialog.tsx'
import './EditableList.css'
import { showNotice } from './noticeStore.ts'

type Entry = { key: string; name: string }

type Props<Item extends Entry> = {
  title: string
  /** What the list is for. */
  children: ReactNode
  /** What one entry is called, such as "state". */
  noun: string
  items: Item[]
  row: (item: Item) => ReactNode
  /** Why an entry cannot be deleted, when it cannot. */
  keepReason: (item: Item) => string | undefined
  /** What else is lost with an entry. */
  deleteWarning: string
  /** The form that edits an entry, or adds one without an item. */
  form: (item: Item | undefined, close: () => void) => ReactNode
  deletion: {
    mutate: (key: string, options: { onSuccess: () => void }) => void
    isPending: boolean
    error: unknown
    reset: () => void
  }
}

const NEW = 'new'

/**
 * A list whose entries are added and edited in place. When a form or a row
 * goes, the focus moves to the button that opened it or to the next row.
 */
export default function EditableList<Item extends Entry>({
  title,
  children,
  noun,
  items,
  row,
  keepReason,
  deleteWarning,
  form,
  deletion,
}: Props<Item>) {
  // The key of the entry whose form is open, or NEW for the form that adds.
  const [editing, setEditing] = useState<string | null>(null)
  const [deleting, setDeleting] = useState<Item | null>(null)
  const id = useId()

  /** Focuses the button that edits an entry, or else the one that adds. */
  function focusRow(key: string | null | undefined) {
    const button =
      document.getElementById(`${id}-edit-${key}`) ??
      document.getElementById(`${id}-add`)
    button?.focus()
  }

  function open(key: string) {
    setEditing(key)
    setDeleting(null)
  }

  function close() {
    flushSync(() => setEditing(null))
    focusRow(editing)
  }

  function confirmDelete(item: Item) {
    const index = items.findIndex(({ key }) => key === item.key)
    const next = items[index + 1] ?? items[index - 1]
    deletion.mutate(item.key, {
      onSuccess: () => {
        showNotice(`${item.name} deleted`)
        flushSync(() => setDeleting(null))
        focusRow(next?.key)
      },
    })
  }

  return (
    <section className="page-section" aria-labelledby={`${id}-heading`}>
      <div className="editable-list-header">
        <div>
          <div className="page-section-header">
            <h2 id={`${id}-heading`}>{title}</h2>
            <span className="muted">{items.length}</span>
          </div>
          <p className="muted">{children}</p>
        </div>
        <button
          id={`${id}-add`}
          type="button"
          className="btn btn-secondary"
          disabled={editing === NEW}
          onClick={() => open(NEW)}
        >
          <Plus aria-hidden="true" />
          Add {noun}
        </button>
      </div>

      <ul className="card list editable-list">
        {editing === NEW && (
          <li className="editable-list-form">{form(undefined, close)}</li>
        )}
        {items.map((item) => {
          if (editing === item.key) {
            return (
              <li key={item.key} className="editable-list-form">
                {form(item, close)}
              </li>
            )
          }
          const reason = keepReason(item)
          return (
            <li key={item.key} className="list-item editable-list-item">
              {row(item)}
              {reason && (
                <span
                  id={`${id}-reason-${item.key}`}
                  className="editable-list-reason muted"
                >
                  {reason}
                </span>
              )}
              <span className="editable-list-buttons">
                <button
                  id={`${id}-edit-${item.key}`}
                  type="button"
                  className="btn btn-ghost btn-icon"
                  aria-label={`Edit ${item.name}`}
                  title="Edit"
                  onClick={() => open(item.key)}
                >
                  <Pencil aria-hidden="true" />
                </button>
                <button
                  type="button"
                  className="btn btn-ghost btn-icon"
                  aria-label={`Delete ${item.name}`}
                  aria-describedby={
                    reason ? `${id}-reason-${item.key}` : undefined
                  }
                  title={reason ?? 'Delete'}
                  disabled={reason !== undefined}
                  onClick={() => {
                    deletion.reset()
                    setDeleting(item)
                  }}
                >
                  <Trash2 aria-hidden="true" />
                </button>
              </span>
            </li>
          )
        })}
      </ul>

      {deleting && (
        <ConfirmDialog
          title={`Delete ${deleting.name}?`}
          confirmLabel={`Delete ${noun}`}
          pending={deletion.isPending}
          error={deletion.error}
          onConfirm={() => confirmDelete(deleting)}
          onCancel={() => setDeleting(null)}
        >
          {deleteWarning}
        </ConfirmDialog>
      )}
    </section>
  )
}
