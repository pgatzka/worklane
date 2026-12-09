import { useRef, useState } from 'react'
import type { SubmitEvent } from 'react'
import { errorText, hasCode } from '../api/errors.ts'
import { limits } from '../api/generated/limits.ts'
import ErrorAlert from '../shared/ErrorAlert.tsx'
import { showNotice } from '../shared/noticeStore.ts'
import SubmitButton from '../shared/SubmitButton.tsx'
import TextAreaField from '../shared/TextAreaField.tsx'
import TextField from '../shared/TextField.tsx'
import { useUnsavedChanges } from '../shared/unsavedStore.ts'
import { useCreateProject } from './useProjects.ts'

const max = limits.CreateProjectRequest

const EMPTY = { name: '', code: '', description: '' }

export default function CreateProjectForm() {
  const [project, setProject] = useState(EMPTY)
  // The form was sent; from then on it says which fields are empty.
  const [sent, setSent] = useState(false)
  const { mutate, isPending, error, reset } = useCreateProject()
  const nameInput = useRef<HTMLInputElement>(null)
  const codeInput = useRef<HTMLInputElement>(null)
  const nameTaken = hasCode(error, 'name_taken')
  const codeTaken = hasCode(error, 'code_taken')
  const code = project.code.trim()
  const codeInvalid = code.length > max.code || /[^A-Z0-9]/.test(code)
  useUnsavedChanges(
    !isPending && Object.values(project).some((text) => text !== ''),
  )

  function change(part: Partial<typeof EMPTY>) {
    setProject({ ...project, ...part })
    reset()
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = project.name.trim()
    setSent(true)
    if (name === '') {
      nameInput.current?.focus()
      return
    }
    if (code === '' || codeInvalid) {
      codeInput.current?.focus()
      return
    }
    mutate(
      { name, code, description: project.description.trim() },
      {
        onSuccess: (created) => {
          setProject(EMPTY)
          setSent(false)
          showNotice(`Project ${created.name} created`)
          nameInput.current?.focus()
        },
        onError: (refused) =>
          (hasCode(refused, 'code_taken')
            ? codeInput
            : nameInput
          ).current?.focus(),
      },
    )
  }

  return (
    <form
      className="card card-raised form"
      aria-label="Create a project"
      noValidate
      onSubmit={handleSubmit}
    >
      <h2>New project</h2>
      <TextField
        label="Name"
        placeholder="What is the project called?"
        maxLength={max.name}
        inputRef={nameInput}
        value={project.name}
        onChange={(name) => change({ name })}
        error={
          sent && project.name.trim() === ''
            ? 'Enter a name.'
            : nameTaken
              ? errorText(error)
              : undefined
        }
      />
      <TextField
        label="Code"
        placeholder="WEB"
        hint={`Starts the number of every task, as in WEB-12. Up to ${max.code} letters and digits; it cannot be changed later.`}
        inputRef={codeInput}
        value={project.code}
        // Typing in lower case works.
        onChange={(code) => change({ code: code.toUpperCase() })}
        error={
          sent && code === ''
            ? 'Enter a code.'
            : codeInvalid
              ? `Use only the letters A to Z and digits, ${max.code} at most.`
              : codeTaken
                ? errorText(error)
                : undefined
        }
      />
      <TextAreaField
        label="Description"
        maxLength={max.description}
        value={project.description}
        onChange={(description) => change({ description })}
      />
      <ErrorAlert
        title="Could not create the project"
        error={nameTaken || codeTaken ? null : error}
      />
      <div className="actions">
        <SubmitButton pending={isPending} pendingLabel="Creating…">
          Create project
        </SubmitButton>
      </div>
    </form>
  )
}
