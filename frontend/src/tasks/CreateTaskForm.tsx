import { useRef, useState } from 'react'
import type { SubmitEvent } from 'react'
import { limits } from '../api/generated/limits.ts'
import type { Project } from '../api/types.ts'
import ErrorAlert from '../shared/ErrorAlert.tsx'
import LoadFailed from '../shared/LoadFailed.tsx'
import { showNotice } from '../shared/noticeStore.ts'
import SelectField from '../shared/SelectField.tsx'
import SubmitButton from '../shared/SubmitButton.tsx'
import TextAreaField from '../shared/TextAreaField.tsx'
import TextField from '../shared/TextField.tsx'
import { useUnsavedChanges } from '../shared/unsavedStore.ts'
import { useTaskTypes } from '../taskTypes/taskTypes.ts'
import { useCreateTask } from './tasks.ts'

const max = limits.CreateTaskRequest

type Props = {
  /** The projects to choose from; with a single one there is no choice. */
  projects: Project[]
}

export default function CreateTaskForm({ projects }: Props) {
  const only = projects.length === 1 ? projects[0] : undefined
  const [chosenProject, setChosenProject] = useState('')
  const [chosenType, setChosenType] = useState('')
  const [title, setTitle] = useState('')
  const [description, setDescription] = useState('')
  // The form was sent; from then on it says what is missing.
  const [sent, setSent] = useState(false)
  const projectKey = only?.key ?? chosenProject
  const types = useTaskTypes(projectKey)
  const { mutate, isPending, error, reset } = useCreateTask(projectKey)
  const form = useRef<HTMLFormElement>(null)
  const titleInput = useRef<HTMLInputElement>(null)
  useUnsavedChanges(!isPending && (title !== '' || description !== ''))

  const options = types.data ?? []
  // With a single type there is nothing to choose.
  const type =
    options.find(({ key }) => key === chosenType) ??
    (options.length === 1 ? options[0] : undefined)

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    setSent(true)
    if (projectKey === '' || !type || title.trim() === '') {
      const name = projectKey === '' ? 'project' : type ? 'title' : 'type'
      form.current?.querySelector<HTMLElement>(`[name=${name}]`)?.focus()
      return
    }
    mutate(
      {
        type: type.key,
        title: title.trim(),
        description: description.trim(),
      },
      {
        onSuccess: ({ task }) => {
          showNotice(`Task ${task.code} created`)
          setTitle('')
          setDescription('')
          setSent(false)
          titleInput.current?.focus()
        },
      },
    )
  }

  return (
    <form
      ref={form}
      className="card card-raised form"
      aria-label="Create a task"
      noValidate
      onSubmit={handleSubmit}
    >
      <h2>New task</h2>
      {!only && (
        <SelectField
          label="Project"
          name="project"
          placeholder="Choose a project"
          value={projectKey}
          options={projects.map(({ key, code, name }) => ({
            value: key,
            label: `${code} · ${name}`,
          }))}
          onChange={(key) => {
            setChosenProject(key)
            reset()
          }}
          error={sent && projectKey === '' ? 'Choose a project.' : undefined}
        />
      )}
      {types.error && !types.data ? (
        <LoadFailed
          what="the task types"
          error={types.error}
          onRetry={() => void types.refetch()}
        />
      ) : (
        <SelectField
          label="Type"
          name="type"
          placeholder={
            projectKey === ''
              ? 'Choose a project first'
              : types.data
                ? 'Choose a type'
                : 'Loading…'
          }
          value={type?.key ?? ''}
          options={options.map(({ key, name }) => ({
            value: key,
            label: name,
          }))}
          disabled={options.length === 0}
          onChange={setChosenType}
          error={sent && types.data && !type ? 'Choose a type.' : undefined}
        />
      )}
      <TextField
        label="Title"
        name="title"
        placeholder="What needs to be done?"
        maxLength={max.title}
        inputRef={titleInput}
        value={title}
        onChange={setTitle}
        error={sent && title.trim() === '' ? 'Enter a title.' : undefined}
      />
      <TextAreaField
        label="Description"
        maxLength={max.description}
        value={description}
        onChange={setDescription}
      />
      <ErrorAlert title="Could not create the task" error={error} />
      <div className="actions">
        <SubmitButton pending={isPending} pendingLabel="Creating…">
          Create task
        </SubmitButton>
      </div>
    </form>
  )
}
