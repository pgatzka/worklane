import { and, asc, eq, getTableColumns, sql } from 'drizzle-orm'
import type { Database } from '../db/client.ts'
import { violatedUniqueConstraint } from '../db/errors.ts'
import {
  projectFavorites,
  projects,
  taskStates,
  taskTypes,
} from '../db/schema.ts'
import { STARTER_TASK_STATES } from '../taskStates/repository.ts'
import {
  insertWorkflow,
  STARTER_TASK_TYPE,
  starterWorkflow,
} from '../taskTypes/repository.ts'

/** A project as one user sees it: with whether it is their favorite. */
export type Project = typeof projects.$inferSelect & { favorite: boolean }

export type NewProject = {
  key: string
  name: string
  description: string
}

export class ProjectKeyTakenError extends Error {}
export class ProjectNameTakenError extends Error {}

export type ProjectRepository = {
  /** All projects by name; `favorite` is from the view of userId. */
  list(userId: string): Promise<Project[]>
  /** Returns undefined when there is no such project. */
  find(id: string, userId: string): Promise<Project | undefined>
  /**
   * Also gives the project its first task states, STARTER_TASK_STATES,
   * and its first task type, STARTER_TASK_TYPE, with the workflow that
   * every new type gets.
   * actorId is the user who creates the project, or null for the system.
   * Throws ProjectKeyTakenError or ProjectNameTakenError when another
   * project has the key or the name; names are compared without case.
   */
  create(project: NewProject, actorId: string | null): Promise<Project>
  /** Changes an existing project. actorId is the user who changes it. */
  setDescription(
    id: string,
    description: string,
    actorId: string,
  ): Promise<void>
  /**
   * Marks an existing project as a favorite of the user, or removes the
   * mark. Doing either twice changes nothing.
   */
  setFavorite(id: string, userId: string, favorite: boolean): Promise<void>
}

export function createProjectRepository(db: Database): ProjectRepository {
  function select(userId: string) {
    return db
      .select({
        ...getTableColumns(projects),
        favorite: sql<boolean>`${projectFavorites.id} is not null`,
      })
      .from(projects)
      .leftJoin(
        projectFavorites,
        and(
          eq(projectFavorites.projectId, projects.id),
          eq(projectFavorites.userId, userId),
        ),
      )
  }

  return {
    list(userId) {
      return select(userId).orderBy(
        asc(sql`lower(${projects.name})`),
        asc(projects.id),
      )
    },

    async find(id, userId) {
      const [project] = await select(userId).where(eq(projects.id, id))
      return project
    },

    async create(project, actorId) {
      try {
        const created = await db.transaction(async (tx) => {
          const by = { createdBy: actorId, updatedBy: actorId }
          const [inserted] = await tx
            .insert(projects)
            .values({ ...project, ...by })
            .returning()
          const states = await tx
            .insert(taskStates)
            .values(
              STARTER_TASK_STATES.map((state) => ({
                ...state,
                projectId: inserted.id,
                ...by,
              })),
            )
            .returning({ id: taskStates.id, type: taskStates.type })
          const [type] = await tx
            .insert(taskTypes)
            .values({ ...STARTER_TASK_TYPE, projectId: inserted.id, ...by })
            .returning({ id: taskTypes.id })
          await insertWorkflow(tx, type.id, starterWorkflow(states), actorId)
          return inserted
        })
        return { ...created, favorite: false }
      } catch (error) {
        // The names of the constraints are set in ../db/schema.ts.
        const constraint = violatedUniqueConstraint(error)
        if (constraint === 'projects_key_unique') {
          throw new ProjectKeyTakenError(project.key, { cause: error })
        }
        if (constraint === 'projects_name_unique') {
          throw new ProjectNameTakenError(project.name, { cause: error })
        }
        throw error
      }
    },

    async setDescription(id, description, actorId) {
      await db
        .update(projects)
        .set({ description, updatedBy: actorId })
        .where(eq(projects.id, id))
    },

    async setFavorite(id, userId, favorite) {
      if (favorite) {
        await db
          .insert(projectFavorites)
          .values({
            projectId: id,
            userId,
            createdBy: userId,
            updatedBy: userId,
          })
          .onConflictDoNothing()
      } else {
        await db
          .delete(projectFavorites)
          .where(
            and(
              eq(projectFavorites.projectId, id),
              eq(projectFavorites.userId, userId),
            ),
          )
      }
    },
  }
}
