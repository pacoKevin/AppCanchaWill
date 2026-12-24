import { AppError, validationError } from '@/domain/errors'
import type { Role, User } from '@/domain/types'
import type {
  AccessCodeRepository,
  PasswordResetRepository,
  SessionRepository,
  UserRepository,
} from '../ports/repositories'
import type { PasswordHasher, TokenService } from '../ports/security'

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000
const PASSWORD_RESET_TTL_MS = 10 * 60 * 1000
const MIN_PASSWORD_LENGTH = 8
const INVALID_CREDENTIALS = 'Perfil o contraseña incorrectos'
const INVALID_RESET_TOKEN =
  'El enlace de recuperación expiró. Pedí un código nuevo.'

interface AuthDependencies {
  users: UserRepository
  sessions: SessionRepository
  accessCodes: AccessCodeRepository
  passwordResets: PasswordResetRepository
  passwordHasher: PasswordHasher
  tokenService: TokenService
}

export interface LoginResult {
  kind: 'session' | 'recovery'
  token: string
  user: User
}

export class LoginUseCase {
  constructor(private readonly deps: AuthDependencies) {}

  async execute(input: { role: unknown; password: unknown }): Promise<LoginResult> {
    if (!isRole(input.role) || typeof input.password !== 'string') {
      throw new AppError('UNAUTHENTICATED', INVALID_CREDENTIALS)
    }
    const user = await this.deps.users.findByRole(input.role)
    if (!user || !input.password) {
      throw new AppError('UNAUTHENTICATED', INVALID_CREDENTIALS)
    }

    const now = new Date()
    const nowIso = now.toISOString()

    if (this.deps.passwordHasher.verify(input.password, user.passwordHash)) {
      const token = this.deps.tokenService.generate()
      await this.deps.sessions.deleteExpired(nowIso)
      await this.deps.sessions.create({
        tokenHash: this.deps.tokenService.hash(token),
        userId: user.id,
        expiresAt: new Date(now.getTime() + SESSION_TTL_MS).toISOString(),
        createdAt: nowIso,
      })
      return {
        kind: 'session',
        token,
        user: { id: user.id, role: user.role },
      }
    }

    if (await this.deps.accessCodes.consume(user.id, input.password, nowIso)) {
      const token = this.deps.tokenService.generate()
      await this.deps.passwordResets.deleteExpired(nowIso)
      await this.deps.passwordResets.deleteByUserId(user.id)
      await this.deps.passwordResets.create({
        tokenHash: this.deps.tokenService.hash(token),
        userId: user.id,
        expiresAt: new Date(
          now.getTime() + PASSWORD_RESET_TTL_MS,
        ).toISOString(),
        createdAt: nowIso,
      })
      return {
        kind: 'recovery',
        token,
        user: { id: user.id, role: user.role },
      }
    }

    throw new AppError('UNAUTHENTICATED', INVALID_CREDENTIALS)
  }
}

export class AuthenticateSessionUseCase {
  constructor(
    private readonly deps: Pick<
      AuthDependencies,
      'users' | 'sessions' | 'tokenService'
    >,
  ) {}

  async execute(token: string | null | undefined): Promise<User | null> {
    if (!token) return null
    const userId = await this.deps.sessions.findValidUserId(
      this.deps.tokenService.hash(token),
      new Date().toISOString(),
    )
    if (userId === null) return null
    const user = await this.deps.users.findById(userId)
    if (!user) return null
    return { id: user.id, role: user.role }
  }
}

export class LogoutUseCase {
  constructor(
    private readonly deps: Pick<AuthDependencies, 'sessions' | 'tokenService'>,
  ) {}

  async execute(token: string | null | undefined): Promise<void> {
    if (!token) return
    await this.deps.sessions.deleteByTokenHash(
      this.deps.tokenService.hash(token),
    )
  }
}

export class ValidatePasswordResetUseCase {
  constructor(
    private readonly deps: {
      users: UserRepository
      passwordResets: PasswordResetRepository
      tokenService: TokenService
    },
  ) {}

  async execute(token: string | null | undefined): Promise<User | null> {
    if (!token) return null
    const userId = await this.deps.passwordResets.findValidUserId(
      this.deps.tokenService.hash(token),
      new Date().toISOString(),
    )
    if (userId === null) return null
    const user = await this.deps.users.findById(userId)
    if (!user) return null
    return { id: user.id, role: user.role }
  }
}

export class CompletePasswordResetUseCase {
  constructor(
    private readonly deps: {
      users: UserRepository
      passwordResets: PasswordResetRepository
      sessions: SessionRepository
      passwordHasher: PasswordHasher
      tokenService: TokenService
    },
  ) {}

  async execute(
    token: string | null | undefined,
    input: { password: unknown; confirm?: unknown },
  ): Promise<User> {
    if (!token) throw new AppError('UNAUTHENTICATED', INVALID_RESET_TOKEN)

    if (
      typeof input.password !== 'string' ||
      input.password.length < MIN_PASSWORD_LENGTH
    ) {
      throw validationError(
        `La contraseña debe tener al menos ${MIN_PASSWORD_LENGTH} caracteres`,
      )
    }
    if (input.confirm !== undefined && input.confirm !== input.password) {
      throw validationError('Las contraseñas no coinciden')
    }

    const tokenHash = this.deps.tokenService.hash(token)
    const userId = await this.deps.passwordResets.findValidUserId(
      tokenHash,
      new Date().toISOString(),
    )
    if (userId === null) {
      throw new AppError('UNAUTHENTICATED', INVALID_RESET_TOKEN)
    }
    const user = await this.deps.users.findById(userId)
    if (!user) {
      throw new AppError('UNAUTHENTICATED', INVALID_RESET_TOKEN)
    }

    await this.deps.users.updatePasswordHash(
      user.id,
      this.deps.passwordHasher.hash(input.password),
    )
    await this.deps.passwordResets.deleteByUserId(user.id)
    await this.deps.sessions.deleteByUserId(user.id)
    return { id: user.id, role: user.role }
  }
}

function isRole(value: unknown): value is Role {
  return value === 'admin' || value === 'operator'
}
