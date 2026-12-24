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

describe('authentication use cases', async () => {
  it('seeds one admin and one operator account and logs in with password', async () => {
    const { container } = createTestEnvironment()

    const admin = await container.login.execute({
      role: 'admin',
      password: TEST_PASSWORDS.admin,
    })
    const operator = await container.login.execute({
      role: 'operator',
      password: TEST_PASSWORDS.operator,
    })

    expect(admin.user.role).toBe('admin')
    expect(operator.user.role).toBe('operator')
    expect(admin.token).not.toBe(operator.token)
    expect(admin.token).toHaveLength(64)
  })

  it('rejects wrong password and unknown profile without leaking details', async () => {
    const { container } = createTestEnvironment()

    await expectAppError(
      async () => await container.login.execute({ role: 'admin', password: 'incorrecta' }),
      'UNAUTHENTICATED',
    )
    await expectAppError(
      async () =>
        await container.login.execute({
          role: 'intruso' as never,
          password: TEST_PASSWORDS.admin,
        }),
      'UNAUTHENTICATED',
    )
  })

  it('stores hashed session tokens, resolves sessions and revokes on logout', async () => {
    const { container, db } = createTestEnvironment()
    const { token, user } = await container.login.execute({
      role: 'operator',
      password: TEST_PASSWORDS.operator,
    })

    const row = db
      .prepare('SELECT token_hash FROM sessions LIMIT 1')
      .get() as { token_hash: string } | undefined
    expect(row?.token_hash).toHaveLength(64)
    expect(row?.token_hash).not.toBe(token)

    expect(await container.authenticate.execute(token)).toEqual(user)
    expect(await container.authenticate.execute('token-inexistente')).toBeNull()
    expect(await container.authenticate.execute('')).toBeNull()

    await container.logout.execute(token)
    expect(await container.authenticate.execute(token)).toBeNull()
  })

  it('invalidates the session after logout is called twice', async () => {
    const { container } = createTestEnvironment()
    const { token } = await container.login.execute({
      role: 'admin',
      password: TEST_PASSWORDS.admin,
    })
    await container.logout.execute(token)
    await container.logout.execute(token)
    expect(await container.authenticate.execute(token)).toBeNull()
  })

  it('seeds ten hardcoded unused access codes per user', async () => {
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

  it('turns an unused access code into a recovery request and spends it', async () => {
    const { container, db } = createTestEnvironment()
    const code = unusedCodeFor(db, 'admin')

    const recovery = await container.login.execute({
      role: 'admin',
      password: code,
    })
    expect(recovery.kind).toBe('recovery')
    expect(recovery.user.role).toBe('admin')
    expect(recovery.token).toHaveLength(64)

    expect(await container.authenticate.execute(recovery.token)).toBeNull()
    const usedRow = db
      .prepare('SELECT used_at FROM access_codes WHERE code = ?')
      .get(code) as { used_at: string | null }
    expect(usedRow.used_at).not.toBeNull()

    const resetRow = db
      .prepare('SELECT token_hash FROM password_resets LIMIT 1')
      .get() as { token_hash: string }
    expect(resetRow.token_hash).toHaveLength(64)
    expect(resetRow.token_hash).not.toBe(recovery.token)

    await expectAppError(
      async () => await container.login.execute({ role: 'admin', password: code }),
      'UNAUTHENTICATED',
    )

    const operatorCode = unusedCodeFor(db, 'operator')
    await expectAppError(
      async () => await container.login.execute({ role: 'admin', password: operatorCode }),
      'UNAUTHENTICATED',
    )
  })

  it('resets the password with a recovery token, hashes it and revokes sessions', async () => {
    const { container, db } = createTestEnvironment()
    const activeSession = await container.login.execute({
      role: 'operator',
      password: TEST_PASSWORDS.operator,
    })
    const recovery = await container.login.execute({
      role: 'operator',
      password: unusedCodeFor(db, 'operator'),
    })

    expect(await container.validatePasswordReset.execute(recovery.token)).toEqual({
      id: recovery.user.id,
      role: 'operator',
    })

    const newPassword = 'nueva-clave-123'
    await container.completePasswordReset.execute(recovery.token, {
      password: newPassword,
      confirm: newPassword,
    })

    expect(await container.validatePasswordReset.execute(recovery.token)).toBeNull()
    expect(await container.authenticate.execute(activeSession.token)).toBeNull()
    await expectAppError(
      async () =>
        await container.login.execute({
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

    const relogin = await container.login.execute({
      role: 'operator',
      password: newPassword,
    })
    expect(relogin.kind).toBe('session')
    expect(relogin.user.role).toBe('operator')
  })

  it('rejects invalid reset tokens and weak or mismatched passwords', async () => {
    const { container, db } = createTestEnvironment()

    await expectAppError(
      async () =>
        await container.completePasswordReset.execute('token-inexistente', {
          password: 'password-ok',
          confirm: 'password-ok',
        }),
      'UNAUTHENTICATED',
    )
    await expectAppError(
      async () =>
        await container.completePasswordReset.execute(null, {
          password: 'password-ok',
          confirm: 'password-ok',
        }),
      'UNAUTHENTICATED',
    )

    const recovery = await container.login.execute({
      role: 'admin',
      password: unusedCodeFor(db, 'admin'),
    })
    await expectAppError(
      async () =>
        await container.completePasswordReset.execute(recovery.token, {
          password: 'corta',
          confirm: 'corta',
        }),
      'VALIDATION',
    )
    await expectAppError(
      async () =>
        await container.completePasswordReset.execute(recovery.token, {
          password: 'password-ok',
          confirm: 'otra-cosa',
        }),
      'VALIDATION',
    )
    expect(await container.validatePasswordReset.execute(recovery.token)).not.toBeNull()
  })
})
