import { openDatabase } from '@/infrastructure/persistence/sqlite/database'
import { createSqliteContainer } from '@/infrastructure/container'
import type { Role } from '@/domain/types'

export const TEST_PASSWORDS = {
  admin: 'admin-test',
  operator: 'operator-test',
} as const

export function createTestEnvironment() {
  const db = openDatabase(':memory:', {
    seedPasswords: TEST_PASSWORDS,
  })
  const container = createSqliteContainer(db)
  return { db, container }
}

export async function loginAs(
  container: ReturnType<typeof createSqliteContainer>,
  role: Role,
) {
  const result = await container.login.execute({
    role,
    password: TEST_PASSWORDS[role],
  })
  return result.user
}

export function bookingInput(overrides: Record<string, unknown> = {}) {
  return {
    dateKey: '2026-12-23',
    startTime: '18:00',
    courtId: 0,
    client: 'Juan Pérez',
    deposit: '1500',
    note: 'nota inicial',
    paid: false,
    special: false,
    ...overrides,
  }
}
