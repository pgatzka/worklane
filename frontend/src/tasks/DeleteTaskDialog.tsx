import { useNavigate } from 'react-router'
import type { Task } from '../api/types.ts'
import { projectPath } from '../projects/paths.ts'
import ConfirmDialog from '../shared/ConfirmDialog.tsx'
import { LEAVE } from '../shared/leave.ts'
import { showNotice } from '../shared/noticeStore.ts'
import { useDeleteTask } from './tasks.ts'

type Props = {
  task: Task
  onClose: () => void
}

/** Deletes a task and opens its project. */
export default function DeleteTaskDialog({ task, onClose }: Props) {
  const { mutate, isPending, error } = useDeleteTask(task.project.key, task.key)
  const navigate = useNavigate()
  return (
    <ConfirmDialog
      title={`Delete ${task.code}?`}
      confirmLabel="Delete task"
      pending={isPending}
      error={error}
      onConfirm={() =>
        mutate(undefined, {
          onSuccess: () => {
            showNotice(`Task ${task.code} deleted`)
            void navigate(projectPath(task.project.key), {
              replace: true,
              state: LEAVE,
            })
          },
        })
      }
      onCancel={onClose}
    >
      “{task.title}” is deleted for everyone. This cannot be undone.
    </ConfirmDialog>
  )
}
