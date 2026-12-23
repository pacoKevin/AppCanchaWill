import { describe, expect, it } from 'vitest'
import { TEST_PASSWORDS, createTestEnvironment } from './helpers/test-env'
import { expectAppError } from './helpers/assertions'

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
})
