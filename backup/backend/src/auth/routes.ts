import { createHash, randomBytes } from 'node:crypto'
import cookie from '@fastify/cookie'
import type { FastifyInstance, FastifyRequest } from 'fastify'
import { AVATAR_COLORS, AVATAR_ICONS, ROLES } from '../db/schema.ts'
import type { Avatar, User, UserRepository } from '../users/repository.ts'
import {
  hashPassword,
  PASSWORD_MAX_LENGTH,
  PASSWORD_MIN_LENGTH,
  verifyPassword,
} from './passwords.ts'
import type { SessionRepository } from './sessionRepository.ts'

// Who may call a route. Set it with `config: { access }`; a route
// without it needs 'active', so a new route is never open by accident.
//   public:    everyone
//   signed-in: any account, also one that still has to change its password
//   active:    an account that has chosen its own password
//   admin:     an active account with the admin role
export type Access = 'public' | 'signed-in' | 'active' | 'admin'

declare module 'fastify' {
  interface FastifyContextConfig {
    access?: Access
  }
  interface FastifyRequest {
    user: User | null
    sessionTokenHash: string | null
  }
}

type AuthOptions = {
  users: UserRepository
  sessions: SessionRepository
}

const SESSION_COOKIE = 'worklane_session'
const SESSION_SECONDS = 7 * 24 * 60 * 60

export function httpError(statusCode: number, message: string, code?: string) {
  return Object.assign(new Error(message), { statusCode, code })
}

/** The signed-in user of a route whose access is not 'public'. */
export function currentUser(request: FastifyRequest): User {
  if (!request.user) {
    throw new Error('Route has no signed-in user')
  }
  return request.user
}

function hashToken(token: string): string {
  return createHash('sha256').update(token).digest('hex')
}

// What the API tells a client about an account. The response schema
// drops every other column, the password hash in particular.
export const userSchema = {
  type: 'object',
  required: [
    'id',
    'username',
    'role',
    'mustChangePassword',
    'active',
    'avatarIcon',
    'avatarColor',
    'createdAt',
  ],
  properties: {
    id: { type: 'string' },
    username: { type: 'string' },
    role: { type: 'string', enum: ROLES },
    mustChangePassword: { type: 'boolean' },
    active: { type: 'boolean' },
    avatarIcon: { type: 'string', enum: AVATAR_ICONS },
    avatarColor: { type: 'string', enum: AVATAR_COLORS },
    createdAt: { type: 'string', format: 'date-time' },
  },
} as const

const loginSchema = {
  type: 'object',
  required: ['username', 'password'],
  additionalProperties: false,
  properties: {
    username: { type: 'string', maxLength: 200 },
    password: { type: 'string', maxLength: PASSWORD_MAX_LENGTH },
  },
} as const

const changePasswordSchema = {
  type: 'object',
  required: ['currentPassword', 'newPassword'],
  additionalProperties: false,
  properties: {
    currentPassword: { type: 'string', maxLength: PASSWORD_MAX_LENGTH },
    newPassword: {
      type: 'string',
      minLength: PASSWORD_MIN_LENGTH,
      maxLength: PASSWORD_MAX_LENGTH,
    },
  },
} as const

const avatarSchema = {
  type: 'object',
  required: ['avatarIcon', 'avatarColor'],
  additionalProperties: false,
  properties: {
    avatarIcon: { type: 'string', enum: AVATAR_ICONS },
    avatarColor: { type: 'string', enum: AVATAR_COLORS },
  },
} as const

export function registerAuth(
  app: FastifyInstance,
  { users, sessions }: AuthOptions,
) {
  void app.register(cookie)
  app.decorateRequest('user', null)
  app.decorateRequest('sessionTokenHash', null)

  // Verifying against this when the username is unknown takes as long as
  // a real check, so the response time does not reveal which names exist.
  const unknownUserHash = hashPassword(randomBytes(16).toString('hex'))

  // preValidation, so that a request without access is turned away before
  // its body is validated and the answer says nothing about the schema.
  app.addHook('preValidation', async (request) => {
    const access = request.routeOptions.config.access ?? 'active'
    if (access === 'public') {
      return
    }

    const token = request.cookies[SESSION_COOKIE]
    if (token) {
      const tokenHash = hashToken(token)
      const user = await sessions.findUser(tokenHash, new Date())
      if (user) {
        request.user = user
        request.sessionTokenHash = tokenHash
      }
    }

    if (!request.user) {
      throw httpError(401, 'Sign in to continue.')
    }
    if (access === 'signed-in') {
      return
    }
    if (request.user.mustChangePassword) {
      throw httpError(
        403,
        'Change your password first.',
        'password_change_required',
      )
    }
    if (access === 'admin' && request.user.role !== 'admin') {
      throw httpError(403, 'Your account is not allowed to do this.')
    }
  })

  app.post<{ Body: { username: string; password: string } }>(
    '/api/auth/login',
    {
      config: { access: 'public' },
      schema: { body: loginSchema, response: { 200: userSchema } },
    },
    async (request, reply) => {
      const username = request.body.username.trim().toLowerCase()
      const user = await users.findByUsername(username)
      const correct = await verifyPassword(
        request.body.password,
        user?.passwordHash ?? (await unknownUserHash),
      )
      if (!user || !correct) {
        throw httpError(401, 'Wrong username or password.')
      }
      // Only said to someone who knows the password.
      if (!user.active) {
        throw httpError(
          403,
          'This account is deactivated.',
          'account_deactivated',
        )
      }

      const now = new Date()
      await sessions.deleteExpired(now)

      const token = randomBytes(32).toString('base64url')
      await sessions.create({
        tokenHash: hashToken(token),
        userId: user.id,
        expiresAt: new Date(now.getTime() + SESSION_SECONDS * 1000),
      })

      reply.setCookie(SESSION_COOKIE, token, {
        path: '/',
        // Not readable by scripts, and not sent with requests that come
        // from another site, which rules out cross-site request forgery.
        httpOnly: true,
        sameSite: 'strict',
        // Secure whenever the request arrived over HTTPS.
        secure: 'auto',
        maxAge: SESSION_SECONDS,
      })
      return user
    },
  )

  app.post(
    '/api/auth/logout',
    { config: { access: 'signed-in' } },
    async (request, reply) => {
      await sessions.delete(request.sessionTokenHash!)
      reply.clearCookie(SESSION_COOKIE, { path: '/' })
      return reply.status(204).send()
    },
  )

  app.get(
    '/api/auth/me',
    {
      config: { access: 'signed-in' },
      schema: { response: { 200: userSchema } },
    },
    (request) => currentUser(request),
  )

  app.post<{ Body: { currentPassword: string; newPassword: string } }>(
    '/api/auth/password',
    {
      config: { access: 'signed-in' },
      schema: { body: changePasswordSchema, response: { 200: userSchema } },
    },
    async (request) => {
      const user = currentUser(request)
      const { currentPassword, newPassword } = request.body

      // 400 and not 401: the session is fine, the input is not.
      if (!(await verifyPassword(currentPassword, user.passwordHash))) {
        throw httpError(400, 'The current password is wrong.', 'wrong_password')
      }
      if (newPassword === currentPassword) {
        throw httpError(
          400,
          'The new password must differ from the current one.',
          'same_password',
        )
      }

      const updated = await users.setPassword(
        user.id,
        await hashPassword(newPassword),
        false,
        user.id,
      )
      // Whoever else knew the old password is signed out.
      await sessions.deleteOthersOfUser(user.id, request.sessionTokenHash!)
      return updated
    },
  )

  // The icon an account shows for itself.
  app.post<{ Body: Avatar }>(
    '/api/auth/avatar',
    { schema: { body: avatarSchema, response: { 200: userSchema } } },
    (request) => {
      const user = currentUser(request)
      return users.setAvatar(user.id, request.body, user.id)
    },
  )
}
