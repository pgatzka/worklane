import { useRef, useState } from 'react'
import type { SubmitEvent } from 'react'
import { errorText, hasCode } from '../api/errors.ts'
import { limits } from '../api/generated/limits.ts'
import type { Project } from '../api/types.ts'
import ErrorAlert from '../shared/ErrorAlert.tsx'
import { showNotice } from '../shared/noticeStore.ts'
import SubmitButton from '../shared/SubmitButton.tsx'
import TextAreaField from '../shared/TextAreaField.tsx'
import TextField from '../shared/TextField.tsx'
import { useUnsavedChanges } from '../shared/unsavedStore.ts'
import { useChangeProject } from './useProjects.ts'

const max = limits.ChangeProjectRequest

type Props = { project: Project }

export default function ProjectDetailsForm({ project }: Props) {
  const [name, setName] = useState(project.name)
  const [description, setDescription] = useState(project.description)
  const [nameMissing, setNameMissing] = useState(false)
  const { mutate, isPending, error, reset } = useChangeProject(project.key)
  const nameInput = useRef<HTMLInputElement>(null)
  const nameTaken = hasCode(error, 'name_taken')
  const changed =
    name.trim() !== project.name || description.trim() !== project.description
  useUnsavedChanges(changed && !isPending)

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    if (name.trim() === '') {
      setNameMissing(true)
      nameInput.current?.focus()
      return
    }
    mutate(
      { name: name.trim(), description: description.trim() },
      {
        onSuccess: () => showNotice('Project saved'),
        onError: (refused) => {
          if (hasCode(refused, 'name_taken')) {
            nameInput.current?.focus()
          }
        },
      },
    )
  }

  return (
    <form
      className="card card-raised form"
      aria-label="Name and description"
      noValidate
      onSubmit={handleSubmit}
    >
      <TextField
        label="Name"
        maxLength={max.name}
        inputRef={nameInput}
        value={name}
        onChange={(value) => {
          setName(value)
          setNameMissing(false)
          reset()
        }}
        error={
          nameMissing
            ? 'Enter a name.'
            : nameTaken
              ? errorText(error)
              : undefined
        }
      />
      <TextAreaField
        label="Description"
        rows={6}
        maxLength={max.description}
        value={description}
        onChange={(value) => {
          setDescription(value)
          reset()
        }}
      />
      <ErrorAlert
        title="Could not save the project"
        error={nameTaken ? null : error}
      />
      <div className="actions">
        <SubmitButton pending={isPending} pendingLabel="Saving…">
          Save
        </SubmitButton>
      </div>
    </form>
  )
}
