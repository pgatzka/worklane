import { Navigate } from 'react-router'
import type { RouteObject } from 'react-router'
import CrashedPage from './layout/CrashedPage.tsx'
import NotFoundPage from './layout/NotFoundPage.tsx'
import SignedIn from './layout/SignedIn.tsx'
import ProfilePage from './profile/ProfilePage.tsx'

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
          { index: true, element: <Navigate to="/profile" replace /> },
          { path: 'profile', Component: ProfilePage },
          { path: '*', Component: NotFoundPage },
        ],
      },
    ],
  },
]
