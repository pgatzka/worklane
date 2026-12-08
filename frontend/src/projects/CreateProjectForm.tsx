import { useRef, useState } from 'react'
import type { SubmitEvent } from 'react'
import { errorText, hasCode } from '../api/errors.ts'
import { limits } from '../api/generated/limits.ts'
import ErrorAlert from '../shared/ErrorAlert.tsx'
import { showNotice } from '../shared/noticeStore.ts'
import TextAreaField from '../shared/TextAreaField.tsx'
import TextField from '../shared/TextField.tsx'
import { useCreateProject } from './useProjects.ts'

const max = limits.CreateProjectRequest

const EMPTY = { name: '', code: '', description: '' }

export default function CreateProjectForm() {
  const [project, setProject] = useState(EMPTY)
  // Which fields were empty when the form was sent.
  const [missing, setMissing] = useState({ name: false, code: false })
  const { mutate, isPending, error, reset } = useCreateProject()
  const nameInput = useRef<HTMLInputElement>(null)
  const codeInput = useRef<HTMLInputElement>(null)
  const nameTaken = hasCode(error, 'name_taken')
  const codeTaken = hasCode(error, 'code_taken')

  function change(part: Partial<typeof EMPTY>) {
    setProject({ ...project, ...part })
    setMissing({ name: false, code: false })
    reset()
  }

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const name = project.name.trim()
    setMissing({ name: name === '', code: project.code === '' })
    if (name === '') {
      nameInput.current?.focus()
      return
    }
    if (project.code === '') {
      codeInput.current?.focus()
      return
    }
    mutate(
      { name, code: project.code, description: project.description.trim() },
      {
        onSuccess: (created) => {
          setProject(EMPTY)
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
      <TextField
        label="Name"
        placeholder="What is the project called?"
        maxLength={max.name}
        inputRef={nameInput}
        value={project.name}
        onChange={(name) => change({ name })}
        error={
          missing.name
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
        maxLength={max.code}
        inputRef={codeInput}
        value={project.code}
        // Typing in lower case works; anything else is left out.
        onChange={(code) =>
          change({ code: code.toUpperCase().replace(/[^A-Z0-9]/g, '') })
        }
        error={
          missing.code
            ? 'Enter a code.'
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
        <button type="submit" className="btn btn-primary" disabled={isPending}>
          {isPending ? 'Creating…' : 'Create project'}
        </button>
      </div>
    </form>
  )
}
