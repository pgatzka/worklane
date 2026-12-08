import { cleanup, fireEvent, render, screen } from '@testing-library/react'
import { afterEach, expect, test, vi } from 'vitest'
import type { Project } from './api.ts'
import ProjectsPage from './ProjectsPage.tsx'

afterEach(() => {
  cleanup()
  vi.unstubAllGlobals()
})

const website: Project = {
  id: 'p1',
  key: 'WEB',
  name: 'Website',
  description: 'The relaunch',
  favorite: false,
  createdAt: '2026-12-08T10:00:00.000Z',
}

// Answers POST /api/projects and records what was posted.
function stubCreate(reply: () => Response) {
  const posted: unknown[] = []
  vi.stubGlobal(
    'fetch',
    vi.fn(async (_url: string, init?: RequestInit) => {
      posted.push(JSON.parse(String(init?.body)))
      return reply()
    }),
  )
  return posted
}

function renderPage(projects: Project[]) {
  const onCreated = vi.fn()
  const onToggleFavorite = vi.fn()
  render(
    <ProjectsPage
      projects={projects}
      onCreated={onCreated}
      onToggleFavorite={onToggleFavorite}
    />,
  )
  return { onCreated, onToggleFavorite }
}

function fillAndSubmit(name: string, key: string, description = '') {
  fireEvent.change(screen.getByLabelText('Name'), { target: { value: name } })
  fireEvent.change(screen.getByLabelText(/^Key/), { target: { value: key } })
  fireEvent.change(screen.getByLabelText(/Description/), {
    target: { value: description },
  })
  fireEvent.click(screen.getByRole('button', { name: 'Create project' }))
}

test('shows each project with a link to its page', () => {
  renderPage([website])

  const link = screen.getByRole('link', { name: 'Website' })
  expect(link.getAttribute('href')).toBe('#projects/p1')
  expect(screen.getByText('The relaunch')).toBeTruthy()
  expect(screen.getByText('WEB')).toBeTruthy()
})

test('says how to start when there are no projects', () => {
  renderPage([])

  expect(screen.getByText('No projects yet')).toBeTruthy()
})

test('creates a project, hands it on and clears the form', async () => {
  const posted = stubCreate(() => Response.json(website, { status: 201 }))
  const { onCreated } = renderPage([])

  fillAndSubmit('Website', 'web', 'The relaunch')

  await vi.waitFor(() => expect(onCreated).toHaveBeenCalledWith(website))
  // The key was typed in lower case and is sent in upper case.
  expect(posted).toEqual([
    { key: 'WEB', name: 'Website', description: 'The relaunch' },
  ])
  expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe('')
  expect((screen.getByLabelText(/^Key/) as HTMLInputElement).value).toBe('')
})

test('asks for a name instead of sending an empty one', () => {
  const posted = stubCreate(() => Response.json(website, { status: 201 }))
  renderPage([])

  fillAndSubmit('   ', 'WEB')

  expect(screen.getByText('Enter a name.')).toBeTruthy()
  expect(posted).toEqual([])
})

test('asks for a key instead of sending none', () => {
  const posted = stubCreate(() => Response.json(website, { status: 201 }))
  renderPage([])

  fillAndSubmit('Website', '')

  expect(screen.getByText('Enter a key.')).toBeTruthy()
  expect(posted).toEqual([])
})

test('keeps only uppercase letters and digits in the key', () => {
  renderPage([])

  fireEvent.change(screen.getByLabelText(/^Key/), {
    target: { value: 'w-e b!2' },
  })

  expect((screen.getByLabelText(/^Key/) as HTMLInputElement).value).toBe('WEB2')
})

test.each([
  ['key_taken', 'Another project has this key. Choose a different one.'],
  ['name_taken', 'Another project has this name. Choose a different one.'],
])('says so when the server answers %s', async (code, message) => {
  stubCreate(() => Response.json({ code }, { status: 409 }))
  const { onCreated } = renderPage([])

  fillAndSubmit('Website', 'WEB')

  expect(await screen.findByText(message)).toBeTruthy()
  expect((screen.getByLabelText(/^Name/) as HTMLInputElement).value).toBe(
    'Website',
  )
  expect(onCreated).not.toHaveBeenCalled()
})

test('keeps the input when saving fails', async () => {
  stubCreate(() => new Response(null, { status: 500 }))
  const { onCreated } = renderPage([])

  fillAndSubmit('Website', 'WEB')

  expect(await screen.findByText('Could not save the project')).toBeTruthy()
  expect((screen.getByLabelText('Name') as HTMLInputElement).value).toBe(
    'Website',
  )
  expect(onCreated).not.toHaveBeenCalled()
})

test('offers a star that says whether the project is a favorite', () => {
  const { onToggleFavorite } = renderPage([
    website,
    { ...website, id: 'p2', key: 'APP', name: 'App', favorite: true },
  ])

  const add = screen.getByRole('button', {
    name: 'Add Website to your favorites',
  })
  const remove = screen.getByRole('button', {
    name: 'Remove App from your favorites',
  })
  expect(add.getAttribute('aria-pressed')).toBe('false')
  expect(remove.getAttribute('aria-pressed')).toBe('true')

  fireEvent.click(add)

  expect(onToggleFavorite).toHaveBeenCalledWith(website)
})
