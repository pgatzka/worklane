import { screen, within } from '@testing-library/react'
import { expect, test } from 'vitest'
import {
  anna,
  app,
  heading,
  mockBackend,
  noAnswer,
  openApp,
  website,
} from '../testing.tsx'

async function navigation() {
  return within(await screen.findByRole('navigation', { name: 'Main' }))
}

test('lists only the favorite projects', async () => {
  mockBackend({
    'GET /api/me': anna,
    'GET /api/projects': [app, { ...website, favorite: true }],
  })
  openApp('/profile')
  const nav = await navigation()

  expect(
    (await nav.findByRole('link', { name: 'Website' })).getAttribute('href'),
  ).toBe('/projects/key-web')
  expect(nav.queryByRole('link', { name: 'App' })).toBeNull()
})

test('marks the open part of the app', async () => {
  mockBackend({ 'GET /api/me': anna, 'GET /api/projects': [website] })
  openApp('/projects/key-web')
  await heading('Website')
  const nav = await navigation()

  const current = (name: string) =>
    nav.getByRole('link', { name }).getAttribute('aria-current')
  expect(current('Projects')).toBe('page')
  expect(current('Tasks')).toBeNull()
})

test('works without the projects', async () => {
  mockBackend({ 'GET /api/me': anna, 'GET /api/projects': noAnswer })
  openApp('/profile')
  await heading('Profile')

  expect(
    (await navigation()).getByRole('link', { name: 'Projects' }),
  ).toBeTruthy()
})
