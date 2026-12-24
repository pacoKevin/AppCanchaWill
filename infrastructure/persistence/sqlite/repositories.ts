import type { DatabaseSync } from 'node:sqlite'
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

function rethrowReservationConstraint(error: unknown): never {
  if (
    error instanceof Error &&
    error.message.includes('UNIQUE constraint failed')
  ) {
    throw new AppError('CONFLICT', 'Ese horario ya tiene una reserva')
  }
  throw error
}

function asNumber(value: number | bigint): number {
  return Number(value)
}

export class SqliteUserRepository implements UserRepository {
  constructor(private readonly db: DatabaseSync) {}

  async findByRole(role: Role): Promise<StoredUser | null> {
    const row = this.db
      .prepare('SELECT id, role, password_hash FROM users WHERE role = ?')
      .get(role) as unknown as UserRow | undefined
    return row ? mapUser(row) : null
  }

  async findById(id: number): Promise<StoredUser | null> {
    const row = this.db
      .prepare('SELECT id, role, password_hash FROM users WHERE id = ?')
      .get(id) as unknown as UserRow | undefined
    return row ? mapUser(row) : null
  }

  async updatePasswordHash(id: number, passwordHash: string): Promise<void> {
    this.db
      .prepare('UPDATE users SET password_hash = ? WHERE id = ?')
      .run(passwordHash, id)
  }
}

export class SqliteAccessCodeRepository implements AccessCodeRepository {
  constructor(private readonly db: DatabaseSync) {}

  async consume(userId: number, code: string, usedAt: string): Promise<boolean> {
    const result = this.db
      .prepare(
        `UPDATE access_codes
         SET used_at = ?
         WHERE user_id = ? AND code = ? AND used_at IS NULL`,
      )
      .run(usedAt, userId, code)
    return Number(result.changes) > 0
  }
}

export class SqlitePasswordResetRepository implements PasswordResetRepository {
  constructor(private readonly db: DatabaseSync) {}

  async create(input: {
    tokenHash: string
    userId: number
    expiresAt: string
    createdAt: string
  }): Promise<void> {
    this.db
      .prepare(
        `INSERT INTO password_resets (token_hash, user_id, expires_at, created_at)
         VALUES (?, ?, ?, ?)`,
      )
      .run(input.tokenHash, input.userId, input.expiresAt, input.createdAt)
  }

  async findValidUserId(
    tokenHash: string,
    nowIso: string,
  ): Promise<number | null> {
    const row = this.db
      .prepare(
        `SELECT user_id FROM password_resets
         WHERE token_hash = ? AND expires_at > ?`,
      )
      .get(tokenHash, nowIso) as unknown as { user_id: number } | undefined
    return row ? Number(row.user_id) : null
  }

  async deleteByTokenHash(tokenHash: string): Promise<void> {
    this.db
      .prepare('DELETE FROM password_resets WHERE token_hash = ?')
      .run(tokenHash)
  }

  async deleteByUserId(userId: number): Promise<void> {
    this.db
      .prepare('DELETE FROM password_resets WHERE user_id = ?')
      .run(userId)
  }

  async deleteExpired(nowIso: string): Promise<void> {
    this.db
      .prepare('DELETE FROM password_resets WHERE expires_at <= ?')
      .run(nowIso)
  }
}

export class SqliteSessionRepository implements SessionRepository {
  constructor(private readonly db: DatabaseSync) {}

  async create(input: {
    tokenHash: string
    userId: number
    expiresAt: string
    createdAt: string
  }): Promise<void> {
    this.db
      .prepare(
        'INSERT INTO sessions (token_hash, user_id, expires_at, created_at) VALUES (?, ?, ?, ?)',
      )
      .run(input.tokenHash, input.userId, input.expiresAt, input.createdAt)
  }

  async findValidUserId(
    tokenHash: string,
    nowIso: string,
  ): Promise<number | null> {
    const row = this.db
      .prepare(
        'SELECT user_id FROM sessions WHERE token_hash = ? AND expires_at > ?',
      )
      .get(tokenHash, nowIso) as unknown as { user_id: number } | undefined
    return row ? Number(row.user_id) : null
  }

  async deleteByTokenHash(tokenHash: string): Promise<void> {
    this.db
      .prepare('DELETE FROM sessions WHERE token_hash = ?')
      .run(tokenHash)
  }

  async deleteByUserId(userId: number): Promise<void> {
    this.db
      .prepare('DELETE FROM sessions WHERE user_id = ?')
      .run(userId)
  }

  async deleteExpired(nowIso: string): Promise<void> {
    this.db
      .prepare('DELETE FROM sessions WHERE expires_at <= ?')
      .run(nowIso)
  }
}

export class SqliteCourtRepository implements CourtRepository {
  constructor(private readonly db: DatabaseSync) {}

  async list(): Promise<Court[]> {
    const rows = this.db
      .prepare('SELECT id, name FROM courts ORDER BY id ASC')
      .all() as unknown as CourtRow[]
    return rows.map(mapCourt)
  }

  async rename(id: number, name: string): Promise<void> {
    this.db.prepare('UPDATE courts SET name = ? WHERE id = ?').run(name, id)
  }
}

export class SqliteMaintenanceRepository implements MaintenanceRepository {
  constructor(private readonly db: DatabaseSync) {}

  async list(): Promise<Maintenance[]> {
    const rows = this.db
      .prepare('SELECT court_id, started_on FROM maintenance ORDER BY court_id ASC')
      .all() as unknown as MaintenanceRow[]
    return rows.map(mapMaintenance)
  }

  async findByCourtId(courtId: number): Promise<Maintenance | null> {
    const row = this.db
      .prepare('SELECT court_id, started_on FROM maintenance WHERE court_id = ?')
      .get(courtId) as unknown as MaintenanceRow | undefined
    return row ? mapMaintenance(row) : null
  }

  async activate(courtId: number, startedOn: string): Promise<Maintenance> {
    this.db
      .prepare(
        `INSERT INTO maintenance (court_id, started_on) VALUES (?, ?)
         ON CONFLICT(court_id) DO UPDATE SET started_on = excluded.started_on`,
      )
      .run(courtId, startedOn)
    return { courtId, startedOn }
  }

  async deactivate(courtId: number): Promise<void> {
    this.db.prepare('DELETE FROM maintenance WHERE court_id = ?').run(courtId)
  }
}

export class SqliteReservationRepository implements ReservationRepository {
  constructor(private readonly db: DatabaseSync) {}

  async findById(id: number): Promise<Reservation | null> {
    const row = this.db
      .prepare(
        `SELECT r.*, s.color_index AS series_color_index
         FROM reservations r
         LEFT JOIN series s ON s.id = r.series_id
         WHERE r.id = ?`,
      )
      .get(id) as unknown as ReservationRow | undefined
    return row ? mapReservation(row) : null
  }

  async create(input: NewReservation): Promise<Reservation> {
    const now = new Date().toISOString()
    let id: number
    try {
      const result = this.db
        .prepare(
          `INSERT INTO reservations (
            date_key, start_time, end_time, court_id, client, deposit_cents,
            note, paid, special, series_id, status, created_by, created_at,
            updated_by, updated_at
          ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, NULL, ?)`,
        )
        .run(
          input.dateKey,
          input.startTime,
          input.endTime,
          input.courtId,
          input.client,
          input.depositCents,
          input.note,
          input.paid ? 1 : 0,
          input.special ? 1 : 0,
          input.seriesId ?? null,
          input.createdBy,
          now,
          now,
        )
      id = asNumber(result.lastInsertRowid)
    } catch (error) {
      rethrowReservationConstraint(error)
    }
    return this.requireById(id)
  }

  async update(id: number, input: ReservationUpdate): Promise<Reservation> {
    try {
      const result = this.db
        .prepare(
          `UPDATE reservations SET
            date_key = ?, start_time = ?, end_time = ?, court_id = ?,
            client = ?, deposit_cents = ?, note = ?, paid = ?, special = ?,
            updated_by = ?, updated_at = ?
           WHERE id = ? AND status = 'active'`,
        )
        .run(
          input.dateKey,
          input.startTime,
          input.endTime,
          input.courtId,
          input.client,
          input.depositCents,
          input.note,
          input.paid ? 1 : 0,
          input.special ? 1 : 0,
          input.updatedBy,
          new Date().toISOString(),
          id,
        )
      if (Number(result.changes) === 0) {
        throw notFoundError('La reserva no existe o ya fue cancelada')
      }
    } catch (error) {
      if (error instanceof AppError) throw error
      rethrowReservationConstraint(error)
    }
    return this.requireById(id)
  }

  async cancel(id: number, actorId: number, at: string): Promise<void> {
    this.db
      .prepare(
        `UPDATE reservations
         SET status = 'cancelled', updated_by = ?, updated_at = ?
         WHERE id = ? AND status = 'active'`,
      )
      .run(actorId, at, id)
  }

  async listActiveByCourtAndDate(
    dateKey: string,
    courtId: number,
  ): Promise<Reservation[]> {
    const rows = this.db
      .prepare(
        `SELECT r.*, s.color_index AS series_color_index
         FROM reservations r
         LEFT JOIN series s ON s.id = r.series_id
         WHERE r.date_key = ? AND r.court_id = ? AND r.status = 'active'`,
      )
      .all(dateKey, courtId) as unknown as ReservationRow[]
    return rows.map(mapReservation)
  }

  async listActiveBetween(
    startDateKey: string,
    endDateKey: string,
  ): Promise<Reservation[]> {
    const rows = this.db
      .prepare(
        `SELECT r.*, s.color_index AS series_color_index
         FROM reservations r
         LEFT JOIN series s ON s.id = r.series_id
         WHERE r.status = 'active' AND r.date_key >= ? AND r.date_key <= ?
         ORDER BY r.date_key ASC, r.start_time ASC, r.court_id ASC`,
      )
      .all(startDateKey, endDateKey) as unknown as ReservationRow[]
    return rows.map(mapReservation)
  }

  async listAllActive(): Promise<Reservation[]> {
    const rows = this.db
      .prepare(
        `SELECT r.*, s.color_index AS series_color_index
         FROM reservations r
         LEFT JOIN series s ON s.id = r.series_id
         WHERE r.status = 'active'
         ORDER BY r.date_key ASC, r.start_time ASC, r.court_id ASC`,
      )
      .all() as unknown as ReservationRow[]
    return rows.map(mapReservation)
  }

  private async requireById(id: number): Promise<Reservation> {
    const reservation = await this.findById(id)
    if (!reservation) throw notFoundError('La reserva no existe')
    return reservation
  }
}

export class SqliteSeriesRepository implements SeriesRepository {
  constructor(private readonly db: DatabaseSync) {}

  async createWithOccurrences(input: {
    series: NewSeries
    occurrences: Omit<NewReservation, 'seriesId'>[]
  }): Promise<CreateSeriesResult> {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      const seriesResult = this.db
        .prepare(
          `INSERT INTO series (
            court_id, client, start_date, start_time, weeks, color_index,
            state, truncated_from, created_by, created_at
          ) VALUES (?, ?, ?, ?, ?, ?, 'active', NULL, ?, ?)`,
        )
        .run(
          input.series.courtId,
          input.series.client,
          input.series.startDate,
          input.series.startTime,
          input.series.weeks,
          input.series.colorIndex,
          input.series.createdBy,
          input.series.createdAt,
        )
      const seriesId = asNumber(seriesResult.lastInsertRowid)
      const insertReservation = this.db.prepare(
        `INSERT INTO reservations (
          date_key, start_time, end_time, court_id, client, deposit_cents,
          note, paid, special, series_id, status, created_by, created_at,
          updated_by, updated_at
        ) VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, 'active', ?, ?, NULL, ?)`,
      )
      for (const occurrence of input.occurrences) {
        insertReservation.run(
          occurrence.dateKey,
          occurrence.startTime,
          occurrence.endTime,
          occurrence.courtId,
          occurrence.client,
          occurrence.depositCents,
          occurrence.note,
          occurrence.paid ? 1 : 0,
          occurrence.special ? 1 : 0,
          seriesId,
          occurrence.createdBy,
          input.series.createdAt,
          input.series.createdAt,
        )
      }

      const seriesRow = this.db
        .prepare('SELECT * FROM series WHERE id = ?')
        .get(seriesId) as unknown as SeriesRow
      const reservationRows = this.db
        .prepare(
          `SELECT r.*, s.color_index AS series_color_index
           FROM reservations r
           LEFT JOIN series s ON s.id = r.series_id
           WHERE r.series_id = ?
           ORDER BY r.date_key ASC, r.start_time ASC, r.court_id ASC`,
        )
        .all(seriesId) as unknown as ReservationRow[]

      this.db.exec('COMMIT')
      return {
        series: mapSeries(seriesRow),
        reservations: reservationRows.map(mapReservation),
      }
    } catch (error) {
      this.db.exec('ROLLBACK')
      rethrowReservationConstraint(error)
    }
  }

  async findById(id: number): Promise<Series | null> {
    const row = this.db
      .prepare('SELECT * FROM series WHERE id = ?')
      .get(id) as unknown as SeriesRow | undefined
    return row ? mapSeries(row) : null
  }

  async truncate(
    id: number,
    fromDateKey: string,
    actorId: number,
    at: string,
  ): Promise<void> {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      this.db
        .prepare(
          `UPDATE series SET state = 'truncated', truncated_from = ? WHERE id = ?`,
        )
        .run(fromDateKey, id)
      this.db
        .prepare(
          `UPDATE reservations
           SET status = 'cancelled', updated_by = ?, updated_at = ?
           WHERE series_id = ? AND status = 'active' AND date_key >= ?`,
        )
        .run(actorId, at, id, fromDateKey)
      this.db.exec('COMMIT')
    } catch (error) {
      this.db.exec('ROLLBACK')
      throw error
    }
  }

  async cancel(id: number, actorId: number, at: string): Promise<void> {
    this.db.exec('BEGIN IMMEDIATE')
    try {
      this.db
        .prepare(`UPDATE series SET state = 'cancelled' WHERE id = ?`)
        .run(id)
      this.db
        .prepare(
          `UPDATE reservations
           SET status = 'cancelled', updated_by = ?, updated_at = ?
           WHERE series_id = ? AND status = 'active'`,
        )
        .run(actorId, at, id)
      this.db.exec('COMMIT')
    } catch (error) {
      this.db.exec('ROLLBACK')
      throw error
    }
  }

  async count(): Promise<number> {
    const row = this.db
      .prepare('SELECT COUNT(*) AS count FROM series')
      .get() as unknown as { count: number }
    return Number(row.count)
  }
}
