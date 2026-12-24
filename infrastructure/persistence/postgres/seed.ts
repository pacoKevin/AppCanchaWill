import type { Pool } from 'pg'
import type { Role } from '@/domain/types'
import { ScryptPasswordHasher } from '@/infrastructure/crypto/node-security'
import {
  DEFAULT_ACCESS_CODES,
  DEFAULT_SEED_PASSWORDS,
} from '@/infrastructure/persistence/seed-data'

export interface SeedOptions {
  seedPasswords?: Partial<Record<Role, string>>
}

const SEED_LOCK_KEY = 20261224

export async function seedPostgresDatabase(
  pool: Pool,
  options: SeedOptions = {},
): Promise<void> {
  const hasher = new ScryptPasswordHasher()
  const now = new Date().toISOString()
  const client = await pool.connect()
  try {
    await client.query('BEGIN')
    await client.query('SELECT pg_advisory_xact_lock($1)', [SEED_LOCK_KEY])

    for (const role of ['admin', 'operator'] as const) {
      const existing = await client.query<{ id: number }>(
        'SELECT id FROM users WHERE role = $1',
        [role],
      )
      let userId: number
      if (existing.rows[0]) {
        userId = Number(existing.rows[0].id)
      } else {
        const password =
          options.seedPasswords?.[role] ??
          process.env[
            role === 'admin' ? 'SEED_ADMIN_PASSWORD' : 'SEED_OPERATOR_PASSWORD'
          ] ??
          DEFAULT_SEED_PASSWORDS[role]
        const inserted = await client.query<{ id: number }>(
          `INSERT INTO users (role, password_hash, created_at)
           VALUES ($1, $2, $3)
           RETURNING id`,
          [role, hasher.hash(password), now],
        )
        userId = Number(inserted.rows[0].id)
      }

      const codeCount = await client.query<{ count: number }>(
        'SELECT COUNT(*)::int AS count FROM access_codes WHERE user_id = $1',
        [userId],
      )
      if (Number(codeCount.rows[0].count) === 0) {
        for (const code of DEFAULT_ACCESS_CODES[role]) {
          await client.query(
            `INSERT INTO access_codes (user_id, code, used_at, created_at)
             VALUES ($1, $2, NULL, $3)
             ON CONFLICT (user_id, code) DO NOTHING`,
            [userId, code, now],
          )
        }
      }
    }

    for (let index = 0; index < 3; index += 1) {
      await client.query(
        `INSERT INTO courts (id, name) VALUES ($1, $2)
         ON CONFLICT (id) DO NOTHING`,
        [index, `Cancha ${index + 1}`],
      )
    }

    await client.query('COMMIT')
  } catch (error) {
    await client.query('ROLLBACK').catch(() => {})
    throw error
  } finally {
    client.release()
  }
}
