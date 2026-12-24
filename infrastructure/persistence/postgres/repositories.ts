import type { Pool, PoolClient } from 'pg'
import { AppError, notFoundError } from '@/domain/errors'
import type {
  Court,
  Maintenance,
  Reservation,
  Role,
  Series,
  StoredUser,
} from '@/domain/types'
import type {
  AccessCodeRepository,
  CourtRepository,
  CreateSeriesResult,
  MaintenanceRepository,
  NewReservation,
  NewSeries,
  PasswordResetRepository,
  ReservationRepository,
  ReservationUpdate,
  SeriesRepository,
  SessionRepository,
  UserRepository,
} from '@/application/ports/repositories'
import {
  mapCourt,
  mapMaintenance,
  mapReservation,
  mapSeries,
  mapUser,
  type CourtRow,
  type MaintenanceRow,
  type ReservationRow,
  type SeriesRow,
  type UserRow,
} from './mappers'

type Queryable = Pool | PoolClient

function isUniqueViolation(error: unknown): boolean {
  return (
    typeof error === 'object' &&
    error !== null &&
    'code' in error &&
    (error as { code?: unknown }).code === '23505'
  )
}

function rethrowReservationConstraint(error: unknown): never {
  if (isUniqueViolation(error)) {
    throw new AppError('CONFLICT', 'Ese horario ya tiene una reserva')
  }
  throw error
}

export class PostgresUserRepository implements UserRepository {
  constructor(private readonly db: Queryable) {}

  async findByRole(role: Role): Promise<StoredUser | null> {
    const result = await this.db.query<UserRow>(
      'SELECT id, role, password_hash FROM users WHERE role = $1',
      [role],
    )
    const row = result.rows[0]
    return row ? mapUser(row) : null
  }

  async findById(id: number): Promise<StoredUser | null> {
    const result = await this.db.query<UserRow>(
      'SELECT id, role, password_hash FROM users WHERE id = $1',
      [id],
    )
    const row = result.rows[0]
    return row ? mapUser(row) : null
  }

  async updatePasswordHash(id: number, passwordHash: string): Promise<void> {
    await this.db.query(
      'UPDATE users SET password_hash = $1 WHERE id = $2',
      [passwordHash, id],
    )
  }
}

export class PostgresAccessCodeRepository implements AccessCodeRepository {
  constructor(private readonly db: Queryable) {}

  async consume(userId: number, code: string, usedAt: string): Promise<boolean> {
    const result = await this.db.query(
      `UPDATE access_codes
       SET used_at = $1
       WHERE user_id = $2 AND code = $3 AND used_at IS NULL`,
      [usedAt, userId, code],
    )
    return (result.rowCount ?? 0) > 0
  }
}

export class PostgresPasswordResetRepository
  implements PasswordResetRepository
{
  constructor(private readonly db: Queryable) {}

  async create(input: {
    tokenHash: string
    userId: number
    expiresAt: string
    createdAt: string
  }): Promise<void> {
    await this.db.query(
      `INSERT INTO password_resets (token_hash, user_id, expires_at, created_at)
       VALUES ($1, $2, $3, $4)`,
      [input.tokenHash, input.userId, input.expiresAt, input.createdAt],
    )
  }

  async findValidUserId(
    tokenHash: string,
    nowIso: string,
  ): Promise<number | null> {
    const result = await this.db.query<{ user_id: number }>(
      `SELECT user_id FROM password_resets
       WHERE token_hash = $1 AND expires_at > $2`,
      [tokenHash, nowIso],
    )
    const row = result.rows[0]
    return row ? Number(row.user_id) : null
  }

  async deleteByTokenHash(tokenHash: string): Promise<void> {
    await this.db.query(
      'DELETE FROM password_resets WHERE token_hash = $1',
      [tokenHash],
    )
  }

  async deleteByUserId(userId: number): Promise<void> {
    await this.db.query('DELETE FROM password_resets WHERE user_id = $1', [
      userId,
    ])
  }

  async deleteExpired(nowIso: string): Promise<void> {
    await this.db.query(
      'DELETE FROM password_resets WHERE expires_at <= $1',
      [nowIso],
    )
  }
}

export class PostgresSessionRepository implements SessionRepository {
  constructor(private readonly db: Queryable) {}

  async create(input: {
    tokenHash: string
    userId: number
    expiresAt: string
    createdAt: string
  }): Promise<void> {
    await this.db.query(
      `INSERT INTO sessions (token_hash, user_id, expires_at, created_at)
       VALUES ($1, $2, $3, $4)`,
      [input.tokenHash, input.userId, input.expiresAt, input.createdAt],
    )
  }

  async findValidUserId(
    tokenHash: string,
    nowIso: string,
  ): Promise<number | null> {
    const result = await this.db.query<{ user_id: number }>(
      `SELECT user_id FROM sessions
       WHERE token_hash = $1 AND expires_at > $2`,
      [tokenHash, nowIso],
    )
    const row = result.rows[0]
    return row ? Number(row.user_id) : null
  }

  async deleteByTokenHash(tokenHash: string): Promise<void> {
    await this.db.query('DELETE FROM sessions WHERE token_hash = $1', [
      tokenHash,
    ])
  }

  async deleteByUserId(userId: number): Promise<void> {
    await this.db.query('DELETE FROM sessions WHERE user_id = $1', [userId])
  }

  async deleteExpired(nowIso: string): Promise<void> {
    await this.db.query('DELETE FROM sessions WHERE expires_at <= $1', [
      nowIso,
    ])
  }
}

export class PostgresCourtRepository implements CourtRepository {
  constructor(private readonly db: Queryable) {}

  async list(): Promise<Court[]> {
    const result = await this.db.query<CourtRow>(
      'SELECT id, name FROM courts ORDER BY id ASC',
    )
    return result.rows.map(mapCourt)
  }

  async rename(id: number, name: string): Promise<void> {
    await this.db.query('UPDATE courts SET name = $1 WHERE id = $2', [
      name,
      id,
    ])
  }
}

export class PostgresMaintenanceRepository implements MaintenanceRepository {
  constructor(private readonly db: Queryable) {}

  async list(): Promise<Maintenance[]> {
    const result = await this.db.query<MaintenanceRow>(
      'SELECT court_id, started_on FROM maintenance ORDER BY court_id ASC',
    )
    return result.rows.map(mapMaintenance)
  }

  async findByCourtId(courtId: number): Promise<Maintenance | null> {
    const result = await this.db.query<MaintenanceRow>(
      'SELECT court_id, started_on FROM maintenance WHERE court_id = $1',
      [courtId],
    )
    const row = result.rows[0]
    return row ? mapMaintenance(row) : null
  }

  async activate(courtId: number, startedOn: string): Promise<Maintenance> {
    const result = await this.db.query<MaintenanceRow>(
      `INSERT INTO maintenance (court_id, started_on)
       VALUES ($1, $2)
       ON CONFLICT (court_id) DO UPDATE SET started_on = EXCLUDED.started_on
       RETURNING court_id, started_on`,
      [courtId, startedOn],
    )
    return mapMaintenance(result.rows[0])
  }

  async deactivate(courtId: number): Promise<void> {
    await this.db.query('DELETE FROM maintenance WHERE court_id = $1', [
      courtId,
    ])
  }
}

const RESERVATION_SELECT = `
  SELECT r.*, s.color_index AS series_color_index
  FROM reservations r
  LEFT JOIN series s ON s.id = r.series_id
`

export class PostgresReservationRepository implements ReservationRepository {
  constructor(private readonly db: Queryable) {}

  async findById(id: number): Promise<Reservation | null> {
    const result = await this.db.query<ReservationRow>(
      `${RESERVATION_SELECT} WHERE r.id = $1`,
      [id],
    )
    const row = result.rows[0]
    return row ? mapReservation(row) : null
  }

  async create(input: NewReservation): Promise<Reservation> {
    const now = new Date().toISOString()
    let id: number
    try {
      const result = await this.db.query<{ id: number }>(
        `INSERT INTO reservations (
          date_key, start_time, end_time, court_id, client, deposit_cents,
          note, paid, special, series_id, status, created_by, created_at,
          updated_by, updated_at
        ) VALUES (
          $1, $2, $3, $4, $5, $6,
          $7, $8, $9, $10, 'active', $11, $12,
          NULL, $12
        )
        RETURNING id`,
        [
          input.dateKey,
          input.startTime,
          input.endTime,
          input.courtId,
          input.client,
          input.depositCents,
          input.note,
          input.paid,
          input.special,
          input.seriesId ?? null,
          input.createdBy,
          now,
        ],
      )
      id = Number(result.rows[0].id)
    } catch (error) {
      rethrowReservationConstraint(error)
    }
    return this.requireById(id)
  }

  async update(id: number, input: ReservationUpdate): Promise<Reservation> {
    try {
      const result = await this.db.query(
        `UPDATE reservations SET
          date_key = $1, start_time = $2, end_time = $3, court_id = $4,
          client = $5, deposit_cents = $6, note = $7, paid = $8, special = $9,
          updated_by = $10, updated_at = $11
         WHERE id = $12 AND status = 'active'`,
        [
          input.dateKey,
          input.startTime,
          input.endTime,
          input.courtId,
          input.client,
          input.depositCents,
          input.note,
          input.paid,
          input.special,
          input.updatedBy,
          new Date().toISOString(),
          id,
        ],
      )
      if ((result.rowCount ?? 0) === 0) {
        throw notFoundError('La reserva no existe o ya fue cancelada')
      }
    } catch (error) {
      if (error instanceof AppError) throw error
      rethrowReservationConstraint(error)
    }
    return this.requireById(id)
  }

  async cancel(id: number, actorId: number, at: string): Promise<void> {
    await this.db.query(
      `UPDATE reservations
       SET status = 'cancelled', updated_by = $1, updated_at = $2
       WHERE id = $3 AND status = 'active'`,
      [actorId, at, id],
    )
  }

  async listActiveByCourtAndDate(
    dateKey: string,
    courtId: number,
  ): Promise<Reservation[]> {
    const result = await this.db.query<ReservationRow>(
      `${RESERVATION_SELECT}
       WHERE r.date_key = $1 AND r.court_id = $2 AND r.status = 'active'`,
      [dateKey, courtId],
    )
    return result.rows.map(mapReservation)
  }

  async listActiveBetween(
    startDateKey: string,
    endDateKey: string,
  ): Promise<Reservation[]> {
    const result = await this.db.query<ReservationRow>(
      `${RESERVATION_SELECT}
       WHERE r.status = 'active' AND r.date_key >= $1 AND r.date_key <= $2
       ORDER BY r.date_key ASC, r.start_time ASC, r.court_id ASC`,
      [startDateKey, endDateKey],
    )
    return result.rows.map(mapReservation)
  }

  async listAllActive(): Promise<Reservation[]> {
    const result = await this.db.query<ReservationRow>(
      `${RESERVATION_SELECT}
       WHERE r.status = 'active'
       ORDER BY r.date_key ASC, r.start_time ASC, r.court_id ASC`,
    )
    return result.rows.map(mapReservation)
  }

  private async requireById(id: number): Promise<Reservation> {
    const reservation = await this.findById(id)
    if (!reservation) throw notFoundError('La reserva no existe')
    return reservation
  }
}

export class PostgresSeriesRepository implements SeriesRepository {
  constructor(private readonly pool: Pool) {}

  async createWithOccurrences(input: {
    series: NewSeries
    occurrences: Omit<NewReservation, 'seriesId'>[]
  }): Promise<CreateSeriesResult> {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      const seriesInsert = await client.query<{ id: number }>(
        `INSERT INTO series (
          court_id, client, start_date, start_time, weeks, color_index,
          state, truncated_from, created_by, created_at
        ) VALUES ($1, $2, $3, $4, $5, $6, 'active', NULL, $7, $8)
        RETURNING id`,
        [
          input.series.courtId,
          input.series.client,
          input.series.startDate,
          input.series.startTime,
          input.series.weeks,
          input.series.colorIndex,
          input.series.createdBy,
          input.series.createdAt,
        ],
      )
      const seriesId = Number(seriesInsert.rows[0].id)

      for (const occurrence of input.occurrences) {
        await client.query(
          `INSERT INTO reservations (
            date_key, start_time, end_time, court_id, client, deposit_cents,
            note, paid, special, series_id, status, created_by, created_at,
            updated_by, updated_at
          ) VALUES (
            $1, $2, $3, $4, $5, $6,
            $7, $8, $9, $10, 'active', $11, $12,
            NULL, $12
          )`,
          [
            occurrence.dateKey,
            occurrence.startTime,
            occurrence.endTime,
            occurrence.courtId,
            occurrence.client,
            occurrence.depositCents,
            occurrence.note,
            occurrence.paid,
            occurrence.special,
            seriesId,
            occurrence.createdBy,
            input.series.createdAt,
          ],
        )
      }

      const seriesResult = await client.query<SeriesRow>(
        'SELECT * FROM series WHERE id = $1',
        [seriesId],
      )
      const reservationResult = await client.query<ReservationRow>(
        `${RESERVATION_SELECT}
         WHERE r.series_id = $1
         ORDER BY r.date_key ASC, r.start_time ASC, r.court_id ASC`,
        [seriesId],
      )

      await client.query('COMMIT')
      return {
        series: mapSeries(seriesResult.rows[0]),
        reservations: reservationResult.rows.map(mapReservation),
      }
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {})
      rethrowReservationConstraint(error)
    } finally {
      client.release()
    }
  }

  async findById(id: number): Promise<Series | null> {
    const result = await this.pool.query<SeriesRow>(
      'SELECT * FROM series WHERE id = $1',
      [id],
    )
    const row = result.rows[0]
    return row ? mapSeries(row) : null
  }

  async truncate(
    id: number,
    fromDateKey: string,
    actorId: number,
    at: string,
  ): Promise<void> {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      await client.query(
        `UPDATE series SET state = 'truncated', truncated_from = $1 WHERE id = $2`,
        [fromDateKey, id],
      )
      await client.query(
        `UPDATE reservations
         SET status = 'cancelled', updated_by = $1, updated_at = $2
         WHERE series_id = $3 AND status = 'active' AND date_key >= $4`,
        [actorId, at, id, fromDateKey],
      )
      await client.query('COMMIT')
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {})
      throw error
    } finally {
      client.release()
    }
  }

  async cancel(id: number, actorId: number, at: string): Promise<void> {
    const client = await this.pool.connect()
    try {
      await client.query('BEGIN')
      await client.query(`UPDATE series SET state = 'cancelled' WHERE id = $1`, [
        id,
      ])
      await client.query(
        `UPDATE reservations
         SET status = 'cancelled', updated_by = $1, updated_at = $2
         WHERE series_id = $3 AND status = 'active'`,
        [actorId, at, id],
      )
      await client.query('COMMIT')
    } catch (error) {
      await client.query('ROLLBACK').catch(() => {})
      throw error
    } finally {
      client.release()
    }
  }

  async count(): Promise<number> {
    const result = await this.pool.query<{ count: number }>(
      'SELECT COUNT(*)::int AS count FROM series',
    )
    return Number(result.rows[0].count)
  }
}
