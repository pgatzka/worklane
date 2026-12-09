import { useEffect, useRef, useState } from 'react'
import type { SubmitEvent } from 'react'
import { limits } from '../api/generated/limits.ts'
import type { TaskDetails } from '../api/types.ts'
import ErrorAlert from '../shared/ErrorAlert.tsx'
import { showNotice } from '../shared/noticeStore.ts'
import SubmitButton from '../shared/SubmitButton.tsx'
import TextAreaField from '../shared/TextAreaField.tsx'
import TextField from '../shared/TextField.tsx'
import { useUnsavedChanges } from '../shared/unsavedStore.ts'
import './EditTaskForm.css'
import { useChangeTask } from './tasks.ts'

const max = limits.ChangeTaskRequest

type Props = {
  details: TaskDetails
  onClose: () => void
}

/** Changes the title and the description of a task. */
export default function EditTaskForm({ details, onClose }: Props) {
  const { task } = details
  // What the form started with; someone else can change the task meanwhile.
  const [initial] = useState({
    title: task.title,
    description: details.description,
  })
  const [title, setTitle] = useState(initial.title)
  const [description, setDescription] = useState(initial.description)
  const [titleMissing, setTitleMissing] = useState(false)
  const { mutate, isPending, error } = useChangeTask(task.project.key, task.key)
  const titleInput = useRef<HTMLInputElement>(null)
  const titleChanged = title.trim() !== initial.title
  const descriptionChanged = description.trim() !== initial.description
  useUnsavedChanges(!isPending && (titleChanged || descriptionChanged))

  useEffect(() => {
    titleInput.current?.focus()
  }, [])

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (title.trim() === '') {
      setTitleMissing(true)
      titleInput.current?.focus()
      return
    }
    // A field that was not touched keeps what someone else wrote meanwhile.
    mutate(
      {
        title: titleChanged ? title.trim() : undefined,
        description: descriptionChanged ? description.trim() : undefined,
      },
      {
        onSuccess: () => {
          showNotice('Task saved')
          onClose()
        },
      },
    )
  }

  return (
    <form
      className="card form task-edit"
      aria-label="Edit the task"
      noValidate
      onSubmit={handleSubmit}
    >
      <TextField
        label="Title"
        maxLength={max.title}
        inputRef={titleInput}
        value={title}
        onChange={(value) => {
          setTitle(value)
          setTitleMissing(false)
        }}
        error={titleMissing ? 'Enter a title.' : undefined}
      />
      <TextAreaField
        label="Description"
        rows={10}
        maxLength={max.description}
        value={description}
        onChange={setDescription}
      />
      <ErrorAlert title="Could not save the task" error={error} />
      <div className="actions">
        <button
          type="button"
          className="btn btn-secondary"
          disabled={isPending}
          onClick={onClose}
        >
          Cancel
        </button>
        <SubmitButton pending={isPending} pendingLabel="Saving…">
          Save
        </SubmitButton>
      </div>
    </form>
  )
}
