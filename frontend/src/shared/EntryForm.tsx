import { useEffect, useRef, useState } from 'react'
import type { ReactNode, SubmitEvent } from 'react'
import { errorText, hasCode } from '../api/errors.ts'
import ErrorAlert from './ErrorAlert.tsx'
import { showNotice } from './noticeStore.ts'
import TextAreaField from './TextAreaField.tsx'
import TextField from './TextField.tsx'
import { useUnsavedChanges } from './unsavedStore.ts'

type Input = { name: string; description: string }

type Props = {
  /** What one entry is called, such as "state". */
  noun: string
  /** What the form starts with; nothing for an entry that is added. */
  initial: Input | undefined
  max: { name: number; description: number }
  placeholder: string
  /** The fields that only this kind of entry has. */
  children: ReactNode
  saving: {
    mutate: (
      input: Input,
      options: { onSuccess: () => void; onError: (error: unknown) => void },
    ) => void
    isPending: boolean
    error: unknown
  }
  onClose: () => void
}

/** The form of an EditableList: a name, a description and more fields. */
export default function EntryForm({
  noun,
  initial,
  max,
  placeholder,
  children,
  saving,
  onClose,
}: Props) {
  const [name, setName] = useState(initial?.name ?? '')
  const [description, setDescription] = useState(initial?.description ?? '')
  const [nameError, setNameError] = useState<string>()
  const nameInput = useRef<HTMLInputElement>(null)

  useUnsavedChanges(
    !saving.isPending &&
      (name !== (initial?.name ?? '') ||
        description !== (initial?.description ?? '')),
  )

  useEffect(() => {
    nameInput.current?.focus()
  }, [])

  function handleSubmit(event: SubmitEvent<HTMLFormElement>) {
    event.preventDefault()
    const input = { name: name.trim(), description: description.trim() }
    if (input.name === '') {
      setNameError('Enter a name.')
      nameInput.current?.focus()
      return
    }
    saving.mutate(input, {
      onSuccess: () => {
        showNotice(`${input.name} ${initial ? 'saved' : 'added'}`)
        onClose()
      },
      onError: (error) => {
        if (hasCode(error, 'name_taken')) {
          setNameError(errorText(error))
          nameInput.current?.focus()
        }
      },
    })
  }

  return (
    <form
      className="form"
      aria-label={initial ? `Edit ${initial.name}` : `Add ${noun}`}
      noValidate
      onSubmit={handleSubmit}
    >
      <TextField
        label="Name"
        placeholder={placeholder}
        maxLength={max.name}
        inputRef={nameInput}
        value={name}
        onChange={(value) => {
          setName(value)
          setNameError(undefined)
        }}
        error={nameError}
      />
      <TextAreaField
        label="Description"
        rows={2}
        maxLength={max.description}
        value={description}
        onChange={setDescription}
      />
      {children}
      <ErrorAlert
        title={`Could not save the ${noun}`}
        error={hasCode(saving.error, 'name_taken') ? null : saving.error}
      />
      <div className="actions">
        <button
          type="button"
          className="btn btn-ghost"
          disabled={saving.isPending}
          onClick={onClose}
        >
          Cancel
        </button>
        <button
          type="submit"
          className="btn btn-primary"
          disabled={saving.isPending}
        >
          {saving.isPending ? 'Saving…' : initial ? 'Save' : `Add ${noun}`}
        </button>
      </div>
    </form>
  )
}
