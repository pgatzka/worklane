import TasksPage from './tasks/TasksPage.tsx'
import ThemePreview from './ThemePreview.tsx'

function App() {
  // The theme preview has no navigation entry; open it with #theme-preview.
  if (window.location.hash === '#theme-preview') {
    return <ThemePreview />
  }

  return <TasksPage />
}

export default App
