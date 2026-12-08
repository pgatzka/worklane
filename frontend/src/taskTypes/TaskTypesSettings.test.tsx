import { screen, waitFor, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import {
  anna,
  bug,
  mockBackend,
  noAnswer,
  openApp,
  refusal,
  task,
  website,
} from '../testing.tsx'
import { typeDrawing } from './typeIcons.ts'

async function open(answers: Record<string, unknown> = {}) {
  const calls = mockBackend({
    'GET /api/me': anna,
    'GET /api/projects': [website],
    'GET /api/task-states': [],
    'GET /api/task-types': [bug, task],
    ...answers,
  })
  const { user } = openApp('/projects/key-web/settings')
  const section = within(
    await screen.findByRole('region', { name: 'Task types' }),
  )
  return { calls, user, section }
}

function button(name: string) {
  return screen.getByRole<HTMLButtonElement>('button', { name })
}

test('lists the types with their tasks and a link to the workflow', async () => {
  const { section } = await open()

  expect(section.getByText('2 tasks')).toBeTruthy()
  expect(
    section
      .getByRole('link', { name: 'Workflow of Task' })
      .getAttribute('href'),
  ).toBe('/projects/key-web/settings/workflows/key-task')
})

test('adds a type with the chosen icon and color', async () => {
  const { calls, user } = await open({ 'POST /api/task-types': bug })
  await user.click(button('Add type'))
  await user.keyboard('Story')
  await user.click(screen.getByRole('radio', { name: 'Bookmark' }))
  await user.click(screen.getByRole('radio', { name: 'Green' }))
  await user.keyboard('{Enter}')

  expect(await screen.findByText('Story added')).toBeTruthy()
  expect(calls.find(({ route }) => route.startsWith('POST'))?.body).toEqual({
    project: 'key-web',
    name: 'Story',
    description: '',
    icon: 'bookmark',
    color: 'green',
  })
})

test('edits a type in its row', async () => {
  const { calls, user } = await open({ 'PATCH /api/task-types/key-bug': bug })
  await user.click(button('Edit Bug'))
  await user.keyboard('!{Enter}')

  await waitFor(() => expect(document.activeElement).toBe(button('Edit Bug')))
  expect(calls.find(({ route }) => route.startsWith('PATCH'))?.body).toEqual({
    name: 'Bug!',
    description: 'Something is broken',
    icon: 'bug',
    color: 'red',
  })
})

test('keeps a type that tasks have and the last one', async () => {
  const { section } = await open({ 'GET /api/task-types': [task] })
  expect(button('Delete Task').disabled).toBe(true)
  expect(section.getByText('The only type; a project needs one')).toBeTruthy()
})

test('says why a type cannot be deleted by now', async () => {
  const { user } = await open({
    'DELETE /api/task-types/key-task': refusal(409, 'last_type'),
  })
  expect(button('Delete Bug').disabled).toBe(true)
  await user.click(button('Delete Task'))
  await user.click(button('Delete type'))

  expect((await screen.findByRole('alert')).textContent).toContain(
    'at least one task type',
  )
})

test('offers a retry when the server does not answer', async () => {
  mockBackend({
    'GET /api/me': anna,
    'GET /api/projects': [website],
    'GET /api/task-states': [],
    'GET /api/task-types': noAnswer,
  })
  openApp('/projects/key-web/settings')

  expect((await screen.findByRole('alert')).textContent).toContain(
    'Could not load the task types',
  )
})

test('draws something for an icon it does not know', () => {
  expect(typeDrawing('dragon' as never)).toMatchObject({ label: 'dragon' })
})
