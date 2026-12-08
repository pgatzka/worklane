import { screen } from '@testing-library/react'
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

test('opens the project of the address', async () => {
  mockBackend({ 'GET /api/me': anna, 'GET /api/projects': [app, website] })
  openApp('/projects/key-web')

  expect(await heading('Website')).toBeTruthy()
  expect(document.title).toBe('Website – worklane')
  expect(
    screen.getByRole('link', { name: 'Settings' }).getAttribute('href'),
  ).toBe('/projects/key-web/settings')
})

test('says so when the project does not exist', async () => {
  mockBackend({ 'GET /api/me': anna, 'GET /api/projects': [app] })
  openApp('/projects/key-web')

  expect(await heading('Project not found')).toBeTruthy()
})

test('loads the list again for a project that is newer than the list', async () => {
  const projects = [app]
  mockBackend({ 'GET /api/me': anna, 'GET /api/projects': () => projects })
  const { router } = openApp('/projects')
  await screen.findByRole('link', { name: 'App' })
  projects.push(website)
  await router.navigate('/projects/key-web')

  expect(await heading('Website')).toBeTruthy()
})

test('does not call a project missing when the server does not answer', async () => {
  mockBackend({ 'GET /api/me': anna, 'GET /api/projects': noAnswer })
  openApp('/projects/key-web')

  expect((await screen.findByRole('alert')).textContent).toContain(
    'Could not load the project',
  )
})

test('shows "not found" for an unknown address below a project', async () => {
  mockBackend({ 'GET /api/me': anna, 'GET /api/projects': [website] })
  openApp('/projects/key-web/nothing')

  expect(await heading('Page not found')).toBeTruthy()
})
