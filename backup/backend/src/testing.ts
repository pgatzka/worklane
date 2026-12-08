// In-memory stand-ins for the repositories, for tests without a database.
import { buildApp } from './app.ts'
import { hashPassword } from './auth/passwords.ts'
import type { NewSession, SessionRepository } from './auth/sessionRepository.ts'
import {
  ProjectKeyTakenError,
  ProjectNameTakenError,
} from './projects/repository.ts'
import type { Project, ProjectRepository } from './projects/repository.ts'
import type { Task, TaskRepository } from './tasks/repository.ts'
import {
  STARTER_TASK_STATES,
  TaskStateInUseError,
  TaskStateNameTakenError,
} from './taskStates/repository.ts'
import type { TaskState, TaskStateRepository } from './taskStates/repository.ts'
import {
  STARTER_TASK_TYPE,
  starterWorkflow,
  TaskTypeInUseError,
  TaskTypeNameTakenError,
  WorkflowStateInUseError,
} from './taskTypes/repository.ts'
import type {
  TaskType,
  TaskTypeRepository,
  Workflow,
} from './taskTypes/repository.ts'
import { UsernameTakenError } from './users/repository.ts'
import type { Role, User, UserRepository } from './users/repository.ts'

const NOW = new Date('2026-12-08T10:00:00Z')

function id(prefix: number, index: number) {
  return `0000000${prefix}-0000-4000-8000-00000000000${index}`
}

type StoredProject = Omit<Project, 'favorite'>

export function memoryProjects(
  taskTypes: Pick<TaskTypeRepository, 'create'>,
  taskStates: Pick<TaskStateRepository, 'create'>,
): ProjectRepository & {
  stored: StoredProject[]
  /** One "userId projectId" entry per favorite. */
  favorites: Set<string>
} {
  const stored: StoredProject[] = []
  const favorites = new Set<string>()
  function seenBy(userId: string) {
    return (project: StoredProject) => ({
      ...project,
      favorite: favorites.has(`${userId} ${project.id}`),
    })
  }
  return {
    stored,
    favorites,
    async list(userId) {
      return stored
        .toSorted((a, b) => a.name.localeCompare(b.name))
        .map(seenBy(userId))
    },
    async find(projectId, userId) {
      const project = stored.find((existing) => existing.id === projectId)
      return project && seenBy(userId)(project)
    },
    async create(project, actorId) {
      if (stored.some((existing) => existing.key === project.key)) {
        throw new ProjectKeyTakenError(project.key)
      }
      const name = project.name.toLowerCase()
      if (stored.some((existing) => existing.name.toLowerCase() === name)) {
        throw new ProjectNameTakenError(project.name)
      }
      const created = {
        id: id(2, stored.length),
        createdAt: NOW,
        createdBy: actorId,
        updatedAt: NOW,
        updatedBy: actorId,
        taskCounter: 0,
        ...project,
      }
      stored.push(created)
      for (const state of STARTER_TASK_STATES) {
        await taskStates.create(created.id, state, actorId)
      }
      await taskTypes.create(created.id, STARTER_TASK_TYPE, actorId)
      return { ...created, favorite: false }
    },
    async setDescription(projectId, description, actorId) {
      const project = stored.find((existing) => existing.id === projectId)
      if (project) {
        Object.assign(project, { description, updatedBy: actorId })
      }
    },
    async setFavorite(projectId, userId, favorite) {
      if (favorite) {
        favorites.add(`${userId} ${projectId}`)
      } else {
        favorites.delete(`${userId} ${projectId}`)
      }
    },
  }
}

/** projectKey returns the key of the project with the id. */
export function memoryTasks(
  projectKey: (projectId: string) => string,
): TaskRepository & { stored: Task[] } {
  const stored: Task[] = []
  // The number of the last task of each project, also when it is deleted.
  const counters = new Map<string, number>()
  let created = 0
  return {
    stored,
    async list(projectId) {
      return stored
        .filter((task) => !projectId || task.projectId === projectId)
        .toReversed()
    },
    async create(task, actorId) {
      const number = (counters.get(task.projectId) ?? 0) + 1
      counters.set(task.projectId, number)
      const added = {
        id: id(0, created++),
        createdAt: NOW,
        createdBy: actorId,
        updatedAt: NOW,
        updatedBy: actorId,
        key: `${projectKey(task.projectId)}-${number}`,
        assigneeId: null,
        ...task,
      }
      stored.push(added)
      return added
    },
    async find(taskId) {
      return stored.find((task) => task.id === taskId)
    },
    async update(taskId, changes, actorId) {
      const task = stored.find((existing) => existing.id === taskId)
      return task && Object.assign(task, changes, { updatedBy: actorId })
    },
    async delete(taskId) {
      stored.splice(0, stored.length, ...stored.filter((t) => t.id !== taskId))
    },
  }
}

type StoredTaskState = Omit<TaskState, 'taskCount'>

const STATE_TYPE_ORDER = ['open', 'in_progress', 'done']

export function memoryTaskStates(tasks: {
  stored: Task[]
}): TaskStateRepository & { stored: StoredTaskState[] } {
  const stored: StoredTaskState[] = []
  let created = 0
  function counted(state: StoredTaskState) {
    return {
      ...state,
      taskCount: tasks.stored.filter((task) => task.stateId === state.id)
        .length,
    }
  }
  function checkName(projectId: string, name: string, exceptId?: string) {
    const taken = stored.some(
      (existing) =>
        existing.projectId === projectId &&
        existing.id !== exceptId &&
        existing.name.toLowerCase() === name.toLowerCase(),
    )
    if (taken) {
      throw new TaskStateNameTakenError(name)
    }
  }
  return {
    stored,
    async list(projectId) {
      return stored
        .filter((state) => !projectId || state.projectId === projectId)
        .toSorted(
          (a, b) =>
            STATE_TYPE_ORDER.indexOf(a.type) -
              STATE_TYPE_ORDER.indexOf(b.type) || a.name.localeCompare(b.name),
        )
        .map(counted)
    },
    async find(stateId) {
      const state = stored.find((existing) => existing.id === stateId)
      return state && counted(state)
    },
    async create(projectId, state, actorId) {
      checkName(projectId, state.name)
      const added = {
        id: id(4, created++),
        createdAt: NOW,
        createdBy: actorId,
        updatedAt: NOW,
        updatedBy: actorId,
        projectId,
        ...state,
      }
      stored.push(added)
      return counted(added)
    },
    async update(stateId, state, actorId) {
      const existing = stored.find((each) => each.id === stateId)
      if (!existing) {
        return undefined
      }
      checkName(existing.projectId, state.name, stateId)
      return counted(Object.assign(existing, state, { updatedBy: actorId }))
    },
    async delete(stateId) {
      if (tasks.stored.some((task) => task.stateId === stateId)) {
        throw new TaskStateInUseError(stateId)
      }
      stored.splice(0, stored.length, ...stored.filter((s) => s.id !== stateId))
    },
  }
}

type StoredTaskType = Omit<TaskType, 'taskCount'>

export function memoryTaskTypes(
  tasks: { stored: Task[] },
  taskStates: Pick<TaskStateRepository, 'list'> & { stored: { id: string }[] },
): TaskTypeRepository & { stored: StoredTaskType[] } {
  const stored: StoredTaskType[] = []
  let created = 0
  function counted(type: StoredTaskType) {
    // A state that was deleted is in no workflow anymore.
    const exists = (stateId: string) =>
      taskStates.stored.some((state) => state.id === stateId)
    const workflow: Workflow = {
      startStateId: type.workflow.startStateId,
      stateIds: type.workflow.stateIds.filter(exists),
      transitions: type.workflow.transitions.filter(
        (transition) =>
          exists(transition.fromStateId) && exists(transition.toStateId),
      ),
    }
    return {
      ...type,
      workflow,
      taskCount: tasks.stored.filter((task) => task.typeId === type.id).length,
    }
  }
  function checkName(projectId: string, name: string, exceptId?: string) {
    const taken = stored.some(
      (existing) =>
        existing.projectId === projectId &&
        existing.id !== exceptId &&
        existing.name.toLowerCase() === name.toLowerCase(),
    )
    if (taken) {
      throw new TaskTypeNameTakenError(name)
    }
  }
  return {
    stored,
    async list(projectId) {
      return stored
        .filter((type) => !projectId || type.projectId === projectId)
        .toSorted((a, b) => a.name.localeCompare(b.name))
        .map(counted)
    },
    async find(typeId) {
      const type = stored.find((existing) => existing.id === typeId)
      return type && counted(type)
    },
    async create(projectId, type, actorId) {
      checkName(projectId, type.name)
      const added = {
        id: id(3, created++),
        createdAt: NOW,
        createdBy: actorId,
        updatedAt: NOW,
        updatedBy: actorId,
        projectId,
        ...type,
        workflow: starterWorkflow(await taskStates.list(projectId)),
      }
      stored.push(added)
      return counted(added)
    },
    async update(typeId, type, actorId) {
      const existing = stored.find((each) => each.id === typeId)
      if (!existing) {
        return undefined
      }
      checkName(existing.projectId, type.name, typeId)
      return counted(Object.assign(existing, type, { updatedBy: actorId }))
    },
    async setWorkflow(typeId, workflow, actorId) {
      const existing = stored.find((each) => each.id === typeId)
      if (!existing) {
        return undefined
      }
      const inUse = tasks.stored.some(
        (task) =>
          task.typeId === typeId && !workflow.stateIds.includes(task.stateId),
      )
      if (inUse) {
        throw new WorkflowStateInUseError(typeId)
      }
      return counted(Object.assign(existing, { workflow, updatedBy: actorId }))
    },
    async delete(typeId) {
      if (tasks.stored.some((task) => task.typeId === typeId)) {
        throw new TaskTypeInUseError(typeId)
      }
      stored.splice(0, stored.length, ...stored.filter((t) => t.id !== typeId))
    },
  }
}

export function memoryUsers(): UserRepository & { stored: User[] } {
  const stored: User[] = []
  return {
    stored,
    async count() {
      return stored.length
    },
    async list() {
      return stored.toSorted((a, b) => a.username.localeCompare(b.username))
    },
    async find(userId) {
      return stored.find((user) => user.id === userId)
    },
    async findByUsername(username) {
      return stored.find((user) => user.username === username)
    },
    async create(user, actorId) {
      if (stored.some((existing) => existing.username === user.username)) {
        throw new UsernameTakenError(user.username)
      }
      const created = {
        id: id(1, stored.length),
        createdAt: NOW,
        createdBy: actorId,
        updatedAt: NOW,
        updatedBy: actorId,
        active: true,
        avatarIcon: 'user' as const,
        avatarColor: 'blue' as const,
        ...user,
      }
      stored.push(created)
      return created
    },
    async setPassword(userId, passwordHash, mustChangePassword, actorId) {
      const user = stored.find((existing) => existing.id === userId)
      return (
        user &&
        Object.assign(user, {
          passwordHash,
          mustChangePassword,
          updatedBy: actorId,
        })
      )
    },
    async setActive(userId, active, actorId) {
      const user = stored.find((existing) => existing.id === userId)
      return user && Object.assign(user, { active, updatedBy: actorId })
    },
    async setAvatar(userId, { avatarIcon, avatarColor }, actorId) {
      const user = stored.find((existing) => existing.id === userId)
      return (
        user &&
        Object.assign(user, { avatarIcon, avatarColor, updatedBy: actorId })
      )
    },
  }
}

export function memorySessions(
  users: UserRepository & { stored: User[] },
): SessionRepository & { stored: NewSession[] } {
  const stored: NewSession[] = []
  function remove(matches: (session: NewSession) => boolean) {
    stored.splice(0, stored.length, ...stored.filter((s) => !matches(s)))
  }
  return {
    stored,
    async create(session) {
      stored.push(session)
    },
    async findUser(tokenHash, now) {
      const session = stored.find(
        (s) => s.tokenHash === tokenHash && s.expiresAt > now,
      )
      return users.stored.find(
        (user) => user.id === session?.userId && user.active,
      )
    },
    async delete(tokenHash) {
      remove((s) => s.tokenHash === tokenHash)
    },
    async deleteOthersOfUser(userId, keepTokenHash) {
      remove((s) => s.userId === userId && s.tokenHash !== keepTokenHash)
    },
    async deleteAllOfUser(userId) {
      remove((s) => s.userId === userId)
    },
    async deleteExpired(now) {
      remove((s) => s.expiresAt <= now)
    },
  }
}

/** An app on in-memory repositories, which the tests can inspect. */
export function buildTestApp(overrides: { tasks?: TaskRepository } = {}) {
  const tasks = memoryTasks(
    (projectId) =>
      projects.stored.find((project) => project.id === projectId)?.key ?? '',
  )
  const taskStates = memoryTaskStates(tasks)
  const taskTypes = memoryTaskTypes(tasks, taskStates)
  const projects = memoryProjects(taskTypes, taskStates)
  const users = memoryUsers()
  const sessions = memorySessions(users)
  const app = buildApp({
    projects,
    tasks: overrides.tasks ?? tasks,
    taskStates,
    taskTypes,
    users,
    sessions,
  })
  return { app, projects, tasks, taskStates, taskTypes, users, sessions }
}

type TestApp = ReturnType<typeof buildTestApp>

export async function addUser(
  { users }: TestApp,
  username: string,
  password: string,
  options: { role?: Role; mustChangePassword?: boolean } = {},
) {
  return users.create(
    {
      username,
      passwordHash: await hashPassword(password),
      role: options.role ?? 'user',
      mustChangePassword: options.mustChangePassword ?? false,
    },
    null,
  )
}

/** Adds a project that the system created; its key is P and a number. */
export function addProject({ projects }: TestApp, name = 'Website') {
  const key = `P${projects.stored.length}`
  return projects.create({ key, name, description: '' }, null)
}

/** Signs in and returns the headers that carry the session. */
export async function signIn(
  { app }: TestApp,
  username: string,
  password: string,
) {
  const response = await app.inject({
    method: 'POST',
    url: '/api/auth/login',
    payload: { username, password },
  })
  const [session] = response.cookies
  if (!session) {
    throw new Error(`Sign-in failed with status ${response.statusCode}`)
  }
  return { cookie: `${session.name}=${session.value}` }
}

/** Adds an account and signs it in. */
export async function signedIn(
  test: TestApp,
  options: { role?: Role; mustChangePassword?: boolean } = {},
) {
  const name = `${options.role ?? 'user'}${test.users.stored.length}`
  await addUser(test, name, 'correct horse', options)
  return signIn(test, name, 'correct horse')
}
