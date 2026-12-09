import type { RouteObject } from 'react-router'
import CrashedPage from './layout/CrashedPage.tsx'
import NotFoundPage from './layout/NotFoundPage.tsx'
import SignedIn from './layout/SignedIn.tsx'
import ProfilePage from './profile/ProfilePage.tsx'
import ProjectPage from './projects/ProjectPage.tsx'
import ProjectRoute from './projects/ProjectRoute.tsx'
import ProjectSettingsPage from './projects/ProjectSettingsPage.tsx'
import ProjectsPage from './projects/ProjectsPage.tsx'
import TaskPage from './tasks/TaskPage.tsx'
import TasksPage from './tasks/TasksPage.tsx'

/** Every address of the app. */
export const routes: RouteObject[] = [
  {
    Component: SignedIn,
    ErrorBoundary: CrashedPage,
    children: [
      {
        // A page that crashes leaves the shell around it alone.
        ErrorBoundary: CrashedPage,
        children: [
          { index: true, Component: TasksPage },
          { path: 'projects', Component: ProjectsPage },
          {
            path: 'projects/:projectKey',
            Component: ProjectRoute,
            children: [
              { index: true, Component: ProjectPage },
              { path: 'tasks/:taskKey', Component: TaskPage },
              { path: 'settings', Component: ProjectSettingsPage },
              {
                path: 'settings/workflows/:typeKey',
                // The diagram is large, and no other page needs it.
                lazy: async () => ({
                  Component: (await import('./workflows/WorkflowPage.tsx'))
                    .default,
                }),
              },
              { path: '*', Component: NotFoundPage },
            ],
          },
          { path: 'profile', Component: ProfilePage },
          { path: '*', Component: NotFoundPage },
        ],
      },
    ],
  },
]
