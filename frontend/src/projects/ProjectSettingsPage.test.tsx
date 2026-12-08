import { screen, waitFor } from '@testing-library/react'
import { expect, test } from 'vitest'
import {
  anna,
  heading,
  mockBackend,
  noAnswer,
  openApp,
  refusal,
  website,
} from '../testing.tsx'

async function open(answers: Record<string, unknown> = {}) {
  const calls = mockBackend({
    'GET /api/me': anna,
    'GET /api/projects': [website],
    'GET /api/task-types': [],
    'GET /api/task-states': [],
    ...answers,
  })
  const { user, router } = openApp('/projects/key-web/settings')
  await heading('Project settings')
  const name = screen.getByRole<HTMLInputElement>('textbox', { name: 'Name' })
  return { calls, user, router, name }
}

test('renames a project', async () => {
  let project = website
  const { calls, user, name } = await open({
    'GET /api/projects': () => [project],
    'PATCH /api/projects/key-web': () => {
      project = { ...website, name: 'Shop' }
      return project
    },
  })
  await user.clear(name)
  await user.type(name, 'Shop ')
  await user.click(screen.getByRole('button', { name: 'Save' }))

  expect(await screen.findByText('Project saved')).toBeTruthy()
  expect(calls.find((call) => call.route.startsWith('PATCH'))?.body).toEqual({
    name: 'Shop',
    description: 'The shop',
  })
})

test('does not send an empty name', async () => {
  const { calls, user, name } = await open()
  await user.clear(name)
  await user.click(screen.getByRole('button', { name: 'Save' }))

  expect(screen.getByText('Enter a name.')).toBeTruthy()
  expect(calls.some((call) => call.route.startsWith('PATCH'))).toBe(false)
})

test('marks a name that is taken', async () => {
  const { user, name } = await open({
    'PATCH /api/projects/key-web': refusal(409, 'name_taken'),
  })
  await user.type(name, '2')
  await user.click(screen.getByRole('button', { name: 'Save' }))

  await waitFor(() => expect(name.getAttribute('aria-invalid')).toBe('true'))
})

test('warns before unsaved changes are lost', async () => {
  const { user, name } = await open()
  await user.type(name, '2')
  await user.click(screen.getByRole('link', { name: 'Projects' }))

  expect(
    screen.getByRole('dialog', { name: 'Leave without saving?' }),
  ).toBeTruthy()
})

test('asks before it deletes the project, then leads to the list', async () => {
  let projects = [website]
  const { user } = await open({
    'GET /api/projects': () => projects,
    'DELETE /api/projects/key-web': () => {
      projects = []
    },
  })
  await user.click(screen.getByRole('button', { name: 'Delete project' }))
  const dialog = screen.getByRole('dialog', { name: 'Delete Website?' })
  await user.click(
    Array.from(dialog.querySelectorAll('button')).find(
      (button) => button.textContent === 'Delete project',
    )!,
  )

  expect(await heading('Projects')).toBeTruthy()
  expect(screen.getByText('Project Website deleted')).toBeTruthy()
})

test('says in the dialog why the project was not deleted', async () => {
  const { user } = await open({ 'DELETE /api/projects/key-web': noAnswer })
  await user.click(screen.getByRole('button', { name: 'Delete project' }))
  await user.click(
    screen.getAllByRole('button', { name: 'Delete project' })[1]!,
  )

  expect((await screen.findByRole('alert')).textContent).toContain(
    'Check your connection',
  )
})
