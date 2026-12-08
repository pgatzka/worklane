import type { FastifyInstance, FastifyRequest } from 'fastify'
import { generatePassword, hashPassword } from '../auth/passwords.ts'
import { currentUser, httpError, userSchema } from '../auth/routes.ts'
import type { SessionRepository } from '../auth/sessionRepository.ts'
import {
  ROLES,
  USERNAME_MAX_LENGTH,
  USERNAME_MIN_LENGTH,
} from '../db/schema.ts'
import { UsernameTakenError } from './repository.ts'
import type { Role, User, UserRepository } from './repository.ts'

const newUserSchema = {
  type: 'object',
  required: ['username', 'role'],
  additionalProperties: false,
  properties: {
    username: {
      type: 'string',
      minLength: USERNAME_MIN_LENGTH,
      maxLength: USERNAME_MAX_LENGTH,
      pattern: '^[a-z0-9._-]+$',
    },
    role: { type: 'string', enum: ROLES },
  },
} as const

const userParamsSchema = {
  type: 'object',
  required: ['id'],
  properties: { id: { type: 'string', format: 'uuid' } },
} as const

type UserParams = { Params: { id: string } }

// Also the answer to a password reset.
const createdUserSchema = {
  type: 'object',
  required: ['user', 'initialPassword'],
  properties: {
    user: userSchema,
    initialPassword: { type: 'string' },
  },
} as const

export function registerUserRoutes(
  app: FastifyInstance,
  users: UserRepository,
  sessions: SessionRepository,
) {
  // Admins manage the other accounts here. Their own password has its own
  // page, and deactivating oneself could leave nobody who can undo it.
  function otherUserId(request: FastifyRequest<UserParams>): string {
    if (request.params.id === currentUser(request).id) {
      throw httpError(
        400,
        'You cannot do this to your own account.',
        'own_account',
      )
    }
    return request.params.id
  }

  function found(user: User | undefined): User {
    if (!user) {
      throw httpError(404, 'There is no such account.')
    }
    return user
  }

  app.get(
    '/api/users',
    {
      config: { access: 'admin' },
      schema: { response: { 200: { type: 'array', items: userSchema } } },
    },
    () => users.list(),
  )

  app.post<{ Body: { username: string; role: Role } }>(
    '/api/users',
    {
      config: { access: 'admin' },
      schema: { body: newUserSchema, response: { 201: createdUserSchema } },
    },
    async (request, reply) => {
      // The only time the password exists in plain text: it is returned
      // once to the admin, and the account must replace it at first sign-in.
      const initialPassword = generatePassword()
      try {
        const user = await users.create(
          {
            username: request.body.username,
            role: request.body.role,
            passwordHash: await hashPassword(initialPassword),
            mustChangePassword: true,
          },
          currentUser(request).id,
        )
        return await reply.status(201).send({ user, initialPassword })
      } catch (error) {
        if (error instanceof UsernameTakenError) {
          throw httpError(409, 'This username is taken.', 'username_taken')
        }
        throw error
      }
    },
  )

  app.post<UserParams>(
    '/api/users/:id/password-reset',
    {
      config: { access: 'admin' },
      schema: {
        params: userParamsSchema,
        response: { 200: createdUserSchema },
      },
    },
    async (request) => {
      const id = otherUserId(request)
      const initialPassword = generatePassword()
      const user = found(
        await users.setPassword(
          id,
          await hashPassword(initialPassword),
          true,
          currentUser(request).id,
        ),
      )
      // The old password no longer opens the account, and neither does a
      // session that was started with it.
      await sessions.deleteAllOfUser(id)
      return { user, initialPassword }
    },
  )

  for (const [action, active] of [
    ['deactivate', false],
    ['activate', true],
  ] as const) {
    app.post<UserParams>(
      `/api/users/:id/${action}`,
      {
        config: { access: 'admin' },
        schema: { params: userParamsSchema, response: { 200: userSchema } },
      },
      async (request) => {
        const id = otherUserId(request)
        const user = found(
          await users.setActive(id, active, currentUser(request).id),
        )
        if (!active) {
          await sessions.deleteAllOfUser(id)
        }
        return user
      },
    )
  }
}
