import { screen, waitFor, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import { anna, mockBackend, noAnswer, openApp, website } from '../testing.tsx'

const add = { name: 'Add Website to your favorites' }
const remove = { name: 'Remove Website from your favorites' }

test('adds a project to the sidebar when it is starred', async () => {
  let favorite = false
  mockBackend({
    'GET /api/me': anna,
    'GET /api/projects': () => [{ ...website, favorite }],
    'PUT /api/projects/key-web/favorite': () => {
      favorite = true
    },
  })
  const { user } = openApp('/projects')
  const star = await screen.findByRole('button', add)
  expect(screen.getByText('Star a project to keep it here.')).toBeTruthy()
  await user.click(star)

  const nav = within(screen.getByRole('navigation', { name: 'Main' }))
  expect(await nav.findByRole('link', { name: 'Website' })).toBeTruthy()
  expect(document.activeElement).toBe(screen.getByRole('button', remove))
})

test('sends one request for a double click', async () => {
  const calls = mockBackend({
    'GET /api/me': anna,
    'GET /api/projects': [website],
    'PUT /api/projects/key-web/favorite': () => new Promise(() => {}),
  })
  const { user } = openApp('/projects')
  await user.click(await screen.findByRole('button', add))
  await user.click(await screen.findByRole('button', remove))

  expect(calls.filter((call) => call.route.includes('favorite'))).toHaveLength(
    1,
  )
})

test('takes the star back when the server does not answer', async () => {
  mockBackend({
    'GET /api/me': anna,
    'GET /api/projects': [website],
    'PUT /api/projects/key-web/favorite': noAnswer,
  })
  const { user } = openApp('/projects')
  await user.click(await screen.findByRole('button', add))

  expect(await screen.findByText(/Could not change the favorite/)).toBeTruthy()
  await waitFor(() => expect(screen.getByRole('button', add)).toBeTruthy())
})
