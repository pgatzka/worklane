import { screen, waitFor, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import {
  anna,
  app,
  heading,
  mockBackend,
  noAnswer,
  openApp,
  refusal,
  website,
} from '../testing.tsx'

function field(name: string) {
  return screen.getByRole<HTMLInputElement>('textbox', { name })
}

async function open(answers: Record<string, unknown>) {
  const calls = mockBackend({ 'GET /api/me': anna, ...answers })
  const { user, router } = openApp('/projects')
  await heading('Projects')
  return { calls, user, router }
}

test('shows each project with a link to its page', async () => {
  await open({ 'GET /api/projects': [app, website] })

  const main = within(screen.getByRole('main'))
  const link = await main.findByRole('link', { name: 'Website' })
  expect(link.getAttribute('href')).toBe('/projects/key-web')
  expect(main.getByText('WEB')).toBeTruthy()
})

test('says how to start when there are no projects', async () => {
  await open({ 'GET /api/projects': [] })

  expect(await screen.findByText('No projects yet')).toBeTruthy()
})

test('offers a retry when the projects cannot be loaded', async () => {
  const answers: Record<string, unknown> = { 'GET /api/me': anna }
  answers['GET /api/projects'] = noAnswer
  mockBackend(answers)
  const { user } = openApp('/projects')
  expect((await screen.findByRole('alert')).textContent).toContain(
    'Could not load the projects',
  )

  answers['GET /api/projects'] = [website]
  await user.click(screen.getByRole('button', { name: 'Try again' }))
  expect(await screen.findByRole('link', { name: 'Website' })).toBeTruthy()
})

test('creates a project, shows it and clears the form', async () => {
  const projects = [app]
  const { calls, user } = await open({
    'GET /api/projects': () => projects,
    'POST /api/projects': () => {
      projects.push(website)
      return website
    },
  })
  await user.type(field('Name'), ' Website ')
  await user.type(field('Code'), 'web')
  await user.type(field('Description (optional)'), ' The shop ')
  await user.click(screen.getByRole('button', { name: 'Create project' }))

  expect(await screen.findByText('Project Website created')).toBeTruthy()
  expect(await screen.findByRole('link', { name: 'Website' })).toBeTruthy()
  expect(
    calls.find((call) => call.route === 'POST /api/projects')?.body,
  ).toEqual({ name: 'Website', code: 'WEB', description: 'The shop' })
  expect(field('Name').value).toBe('')
  expect(document.activeElement).toBe(field('Name'))
})

test('asks for a name and a code instead of sending none', async () => {
  const { calls, user } = await open({ 'GET /api/projects': [] })
  await user.click(screen.getByRole('button', { name: 'Create project' }))

  expect(screen.getByText('Enter a name.')).toBeTruthy()
  expect(screen.getByText('Enter a code.')).toBeTruthy()
  expect(document.activeElement).toBe(field('Name'))
  expect(calls.some((call) => call.route.startsWith('POST'))).toBe(false)
})

test('says what is wrong with a code instead of changing it', async () => {
  const { calls, user } = await open({ 'GET /api/projects': [] })
  await user.type(field('Name'), 'Website')
  await user.type(field('Code'), 'w-b long')
  await user.click(screen.getByRole('button', { name: 'Create project' }))

  expect(field('Code').value).toBe('W-B LONG')
  expect(screen.getByText(/Use only the letters A to Z/)).toBeTruthy()
  expect(document.activeElement).toBe(field('Code'))
  expect(calls.some((call) => call.route.startsWith('POST'))).toBe(false)
})

test('warns before a project that is not created yet is lost', async () => {
  const { user } = await open({ 'GET /api/projects': [] })
  await user.type(field('Name'), 'Website')
  await user.click(screen.getByRole('link', { name: 'anna' }))

  expect(
    screen.getByRole('dialog', { name: 'Leave without saving?' }),
  ).toBeTruthy()
})

test.each([
  ['name_taken', 'Name'],
  ['code_taken', 'Code'],
] as const)('marks the field for %s', async (code, name) => {
  const { user } = await open({
    'GET /api/projects': [],
    'POST /api/projects': refusal(409, code),
  })
  await user.type(field('Name'), 'Website')
  await user.type(field('Code'), 'WEB')
  await user.click(screen.getByRole('button', { name: 'Create project' }))

  await waitFor(() =>
    expect(field(name).getAttribute('aria-invalid')).toBe('true'),
  )
  expect(document.activeElement).toBe(field(name))
  expect(field('Name').value).toBe('Website')
})

test('keeps the input when the server does not answer', async () => {
  const { user } = await open({
    'GET /api/projects': [],
    'POST /api/projects': noAnswer,
  })
  await user.type(field('Name'), 'Website')
  await user.type(field('Code'), 'WEB')
  await user.click(screen.getByRole('button', { name: 'Create project' }))

  expect((await screen.findByRole('alert')).textContent).toContain(
    'Check your connection',
  )
  expect(field('Name').value).toBe('Website')
})
