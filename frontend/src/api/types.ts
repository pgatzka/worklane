import type { components } from './generated/schema.ts'

type Schemas = components['schemas']

export type Account = Schemas['Account']
export type AvatarIcon = Schemas['AvatarIcon']
export type Color = Schemas['Color']
export type ErrorCode = Schemas['ErrorCode']
export type Me = Schemas['Me']
export type Problem = Schemas['Problem']
export type Project = Schemas['Project']
export type Task = Schemas['Task']
export type TaskDetails = Schemas['TaskDetails']
export type TaskPage = Schemas['TaskPage']
export type TaskState = Schemas['TaskState']
export type TaskStateType = Schemas['TaskStateType']
export type TaskType = Schemas['TaskType']
export type TaskTypeIconName = Schemas['TaskTypeIcon']
export type Workflow = Schemas['WorkflowAnswer']
