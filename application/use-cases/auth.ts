import { AppError } from '@/domain/errors'
import type { Role, User } from '@/domain/types'
import type {
  SessionRepository,
  UserRepository,
} from '../ports/repositories'
import type { PasswordHasher, TokenService } from '../ports/security'

const SESSION_TTL_MS = 7 * 24 * 60 * 60 * 1000

interface AuthDependencies {
  users: UserRepository
  sessions: SessionRepository
  passwordHasher: PasswordHasher
  tokenService: TokenService
}

export interface LoginResult {
  token: string
  user: User
}

export class LoginUseCase {
  constructor(private readonly deps: AuthDependencies) {}

  execute(input: { role: unknown; password: unknown }): LoginResult {
    if (!isRole(input.role) || typeof input.password !== 'string') {
      throw new AppError('UNAUTHENTICATED', 'Perfil o contraseña incorrectos')
    }
    const user = this.deps.users.findByRole(input.role)
    if (
      !user ||
      !input.password ||
      !this.deps.passwordHasher.verify(input.password, user.passwordHash)
    ) {
      throw new AppError('UNAUTHENTICATED', 'Perfil o contraseña incorrectos')
    }

    const token = this.deps.tokenService.generate()
    const now = new Date()
    this.deps.sessions.deleteExpired(now.toISOString())
    this.deps.sessions.create({
      tokenHash: this.deps.tokenService.hash(token),
      userId: user.id,
      expiresAt: new Date(now.getTime() + SESSION_TTL_MS).toISOString(),
      createdAt: now.toISOString(),
    })

    return { token, user: { id: user.id, role: user.role } }
  }
}

export class AuthenticateSessionUseCase {
  constructor(
    private readonly deps: Pick<
      AuthDependencies,
      'users' | 'sessions' | 'tokenService'
    >,
  ) {}

  execute(token: string | null | undefined): User | null {
    if (!token) return null
    const userId = this.deps.sessions.findValidUserId(
      this.deps.tokenService.hash(token),
      new Date().toISOString(),
    )
    if (userId === null) return null
    const user = this.deps.users.findById(userId)
    if (!user) return null
    return { id: user.id, role: user.role }
  }
}

export class LogoutUseCase {
  constructor(
    private readonly deps: Pick<AuthDependencies, 'sessions' | 'tokenService'>,
  ) {}

  execute(token: string | null | undefined): void {
    if (!token) return
    this.deps.sessions.deleteByTokenHash(this.deps.tokenService.hash(token))
  }
}

function isRole(value: unknown): value is Role {
  return value === 'admin' || value === 'operator'
}
