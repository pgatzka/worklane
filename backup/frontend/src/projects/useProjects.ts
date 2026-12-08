import { useEffect, useState } from 'react'
import { listProjects, setProjectFavorite } from './api.ts'
import type { Project } from './api.ts'

function byName(a: Project, b: Project) {
  return a.name.localeCompare(b.name, undefined, { sensitivity: 'base' })
}

/**
 * The projects of the signed-in account. They are loaded once and shared,
 * because the sidebar and the pages show the same projects and favorites.
 */
export function useProjects() {
  const [projects, setProjects] = useState<Project[]>([])
  const [load, setLoad] = useState<'loading' | 'failed' | 'ready'>('loading')
  const [attempt, setAttempt] = useState(0)
  const [favoriteFailed, setFavoriteFailed] = useState(false)

  useEffect(() => {
    let ignore = false
    listProjects().then(
      (loaded) => {
        if (!ignore) {
          setProjects(loaded)
          setLoad('ready')
        }
      },
      () => {
        if (!ignore) {
          setLoad('failed')
        }
      },
    )
    return () => {
      ignore = true
    }
  }, [attempt])

  function replace(changed: Project) {
    setProjects((current) =>
      current.map((project) => (project.id === changed.id ? changed : project)),
    )
  }

  return {
    projects,
    load,
    favoriteFailed,
    /** Takes over a project that was changed on the server. */
    replace,

    retry() {
      setLoad('loading')
      setAttempt((count) => count + 1)
    },

    add(project: Project) {
      setProjects((current) => [...current, project].sort(byName))
    },

    /** Shows the change at once and takes it back when saving fails. */
    async toggleFavorite(project: Project) {
      setFavoriteFailed(false)
      replace({ ...project, favorite: !project.favorite })
      try {
        replace(await setProjectFavorite(project.id, !project.favorite))
      } catch {
        replace(project)
        setFavoriteFailed(true)
      }
    },
  }
}

export type Projects = ReturnType<typeof useProjects>
