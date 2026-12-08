import { Link, useParams } from 'react-router'
import PageHeader from '../layout/PageHeader.tsx'
import { projectSettingsPath } from '../projects/paths.ts'
import { useProject } from '../projects/useProject.ts'
import Loaded from '../shared/Loaded.tsx'
import Message from '../shared/Message.tsx'
import { usePageTitle } from '../shared/usePageTitle.ts'
import { useTaskStates } from '../taskStates/taskStates.ts'
import TaskTypeIcon from '../taskTypes/TaskTypeIcon.tsx'
import { useTaskTypes } from '../taskTypes/taskTypes.ts'
import WorkflowEditor from './WorkflowEditor.tsx'

/** The workflow of the task type in the address. */
export default function WorkflowPage() {
  const project = useProject()
  const { typeKey } = useParams()
  const types = useTaskTypes(project.key)
  const states = useTaskStates(project.key)
  const type = types.data?.find(({ key }) => key === typeKey)
  const settings = projectSettingsPath(project.key)
  usePageTitle(type ? `Workflow of ${type.name}` : 'Workflow')

  if (types.data && !type && !types.isFetching) {
    return (
      <Message title="Task type not found">
        <p className="muted">
          It may have been deleted. The project settings list the types.
        </p>
        <Link className="btn btn-primary" to={settings}>
          Go to the settings
        </Link>
      </Message>
    )
  }
  return (
    <div className="page">
      <PageHeader
        back={{ to: settings, label: `Settings of ${project.name}` }}
        title={type ? `Workflow of ${type.name}` : 'Workflow'}
        description={type?.description}
      >
        {type && <TaskTypeIcon type={type} />}
      </PageHeader>
      <Loaded what="the task type" query={types}>
        {() => (
          <Loaded what="the task states" query={states}>
            {(loadedStates) =>
              type && (
                <WorkflowEditor
                  key={type.key}
                  projectKey={project.key}
                  type={type}
                  states={loadedStates}
                />
              )
            }
          </Loaded>
        )}
      </Loaded>
    </div>
  )
}
