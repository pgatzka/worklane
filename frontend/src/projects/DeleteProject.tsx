import { useState } from 'react'
import { useNavigate } from 'react-router'
import type { Project } from '../api/types.ts'
import ConfirmDialog from '../shared/ConfirmDialog.tsx'
import { LEAVE } from '../shared/leave.ts'
import { showNotice } from '../shared/noticeStore.ts'
import './DeleteProject.css'
import { useDeleteProject } from './useProjects.ts'

type Props = { project: Project }

export default function DeleteProject({ project }: Props) {
  const [asking, setAsking] = useState(false)
  const { mutate, isPending, error, reset } = useDeleteProject(project.key)
  const navigate = useNavigate()

  function confirm() {
    mutate(undefined, {
      onSuccess: () => {
        showNotice(`Project ${project.name} deleted`)
        void navigate('/projects', { replace: true, state: LEAVE })
      },
    })
  }

  return (
    <div className="card delete-project">
      <p className="muted">
        Only a project without tasks can be deleted. It is gone for everyone.
      </p>
      <button
        type="button"
        className="btn btn-danger"
        onClick={() => {
          reset()
          setAsking(true)
        }}
      >
        Delete project
      </button>
      {asking && (
        <ConfirmDialog
          title={`Delete ${project.name}?`}
          confirmLabel="Delete project"
          pending={isPending}
          error={error}
          onConfirm={confirm}
          onCancel={() => setAsking(false)}
        >
          The project and its settings are deleted for everyone. This cannot be
          undone.
        </ConfirmDialog>
      )}
    </div>
  )
}
