import { describe, expect, it } from 'vitest'
import type { DatabaseSync } from 'node:sqlite'
import { DEFAULT_ACCESS_CODES } from '@/infrastructure/persistence/sqlite/database'
import type { Role } from '@/domain/types'
import { TEST_PASSWORDS, createTestEnvironment } from './helpers/test-env'
import { expectAppError } from './helpers/assertions'

function unusedCodeFor(db: DatabaseSync, role: Role): string {
  const row = db
    .prepare(
      `SELECT c.code FROM access_codes c
       JOIN users u ON u.id = c.user_id
       WHERE u.role = ? AND c.used_at IS NULL
       ORDER BY c.id ASC LIMIT 1`,
    )
    .get(role) as { code: string } | undefined
  if (!row) throw new Error(`No unused code for ${role}`)
  return row.code
}

describe('authentication use cases', () => {
  it('seeds one admin and one operator account and logs in with password', () => {
    const { container } = createTestEnvironment()

    const admin = container.login.execute({
      role: 'admin',
      password: TEST_PASSWORDS.admin,
    })
    const operator = container.login.execute({
      role: 'operator',
      password: TEST_PASSWORDS.operator,
    })

    expect(admin.user.role).toBe('admin')
    expect(operator.user.role).toBe('operator')
    expect(admin.token).not.toBe(operator.token)
    expect(admin.token).toHaveLength(64)
  })

  it('rejects wrong password and unknown profile without leaking details', () => {
    const { container } = createTestEnvironment()

    expectAppError(
      () => container.login.execute({ role: 'admin', password: 'incorrecta' }),
      'UNAUTHENTICATED',
    )
    expectAppError(
      () =>
        container.login.execute({
          role: 'intruso' as never,
          password: TEST_PASSWORDS.admin,
        }),
      'UNAUTHENTICATED',
    )
  })

  it('stores hashed session tokens, resolves sessions and revokes on logout', () => {
    const { container, db } = createTestEnvironment()
    const { token, user } = container.login.execute({
      role: 'operator',
      password: TEST_PASSWORDS.operator,
    })

    const row = db
      .prepare('SELECT token_hash FROM sessions LIMIT 1')
      .get() as { token_hash: string } | undefined
    expect(row?.token_hash).toHaveLength(64)
    expect(row?.token_hash).not.toBe(token)

    expect(container.authenticate.execute(token)).toEqual(user)
    expect(container.authenticate.execute('token-inexistente')).toBeNull()
    expect(container.authenticate.execute('')).toBeNull()

    container.logout.execute(token)
    expect(container.authenticate.execute(token)).toBeNull()
  })

  it('invalidates the session after logout is called twice', () => {
    const { container } = createTestEnvironment()
    const { token } = container.login.execute({
      role: 'admin',
      password: TEST_PASSWORDS.admin,
    })
    container.logout.execute(token)
    container.logout.execute(token)
    expect(container.authenticate.execute(token)).toBeNull()
  })

  it('seeds ten hardcoded unused access codes per user', () => {
    const { db } = createTestEnvironment()
    const rows = db
      .prepare(
        `SELECT u.role AS role, COUNT(*) AS total
         FROM access_codes c JOIN users u ON u.id = c.user_id
         GROUP BY u.role`,
      )
      .all() as Array<{ role: Role; total: number }>

    for (const role of ['admin', 'operator'] as const) {
      const row = rows.find((item) => item.role === role)
      expect(Number(row?.total)).toBe(10)
    }

    const stored = db
      .prepare(
        `SELECT c.code, c.used_at FROM access_codes c
         JOIN users u ON u.id = c.user_id
         WHERE u.role = 'admin' ORDER BY c.id ASC`,
      )
      .all() as Array<{ code: string; used_at: string | null }>
    expect(stored.map((row) => row.code)).toEqual([
      ...DEFAULT_ACCESS_CODES.admin,
    ])
    expect(stored.every((row) => row.used_at === null)).toBe(true)
  })

  it('turns an unused access code into a recovery request and spends it', () => {
    const { container, db } = createTestEnvironment()
    const code = unusedCodeFor(db, 'admin')

    const recovery = container.login.execute({
      role: 'admin',
      password: code,
    })
    expect(recovery.kind).toBe('recovery')
    expect(recovery.user.role).toBe('admin')
    expect(recovery.token).toHaveLength(64)

    expect(container.authenticate.execute(recovery.token)).toBeNull()
    const usedRow = db
      .prepare('SELECT used_at FROM access_codes WHERE code = ?')
      .get(code) as { used_at: string | null }
    expect(usedRow.used_at).not.toBeNull()

    const resetRow = db
      .prepare('SELECT token_hash FROM password_resets LIMIT 1')
      .get() as { token_hash: string }
    expect(resetRow.token_hash).toHaveLength(64)
    expect(resetRow.token_hash).not.toBe(recovery.token)

    expectAppError(
      () => container.login.execute({ role: 'admin', password: code }),
      'UNAUTHENTICATED',
    )

    const operatorCode = unusedCodeFor(db, 'operator')
    expectAppError(
      () => container.login.execute({ role: 'admin', password: operatorCode }),
      'UNAUTHENTICATED',
    )
  })

  it('resets the password with a recovery token, hashes it and revokes sessions', () => {
    const { container, db } = createTestEnvironment()
    const activeSession = container.login.execute({
      role: 'operator',
      password: TEST_PASSWORDS.operator,
    })
    const recovery = container.login.execute({
      role: 'operator',
      password: unusedCodeFor(db, 'operator'),
    })

    expect(container.validatePasswordReset.execute(recovery.token)).toEqual({
      id: recovery.user.id,
      role: 'operator',
    })

    const newPassword = 'nueva-clave-123'
    container.completePasswordReset.execute(recovery.token, {
      password: newPassword,
      confirm: newPassword,
    })

    expect(container.validatePasswordReset.execute(recovery.token)).toBeNull()
    expect(container.authenticate.execute(activeSession.token)).toBeNull()
    expectAppError(
      () =>
        container.login.execute({
          role: 'operator',
          password: TEST_PASSWORDS.operator,
        }),
      'UNAUTHENTICATED',
    )

    const stored = db
      .prepare('SELECT password_hash FROM users WHERE role = ?')
      .get('operator') as { password_hash: string }
    expect(stored.password_hash.startsWith('scrypt$')).toBe(true)
    expect(stored.password_hash).not.toContain(newPassword)

    const relogin = container.login.execute({
      role: 'operator',
      password: newPassword,
    })
    expect(relogin.kind).toBe('session')
    expect(relogin.user.role).toBe('operator')
  })

  it('rejects invalid reset tokens and weak or mismatched passwords', () => {
    const { container, db } = createTestEnvironment()

    expectAppError(
      () =>
        container.completePasswordReset.execute('token-inexistente', {
          password: 'password-ok',
          confirm: 'password-ok',
        }),
      'UNAUTHENTICATED',
    )
    expectAppError(
      () =>
        container.completePasswordReset.execute(null, {
          password: 'password-ok',
          confirm: 'password-ok',
        }),
      'UNAUTHENTICATED',
    )

    const recovery = container.login.execute({
      role: 'admin',
      password: unusedCodeFor(db, 'admin'),
    })
    expectAppError(
      () =>
        container.completePasswordReset.execute(recovery.token, {
          password: 'corta',
          confirm: 'corta',
        }),
      'VALIDATION',
    )
    expectAppError(
      () =>
        container.completePasswordReset.execute(recovery.token, {
          password: 'password-ok',
          confirm: 'otra-cosa',
        }),
      'VALIDATION',
    )
    expect(container.validatePasswordReset.execute(recovery.token)).not.toBeNull()
  })
})
