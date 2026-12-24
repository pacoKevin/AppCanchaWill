import type {
  Court,
  Maintenance,
  Reservation,
  Role,
  Series,
  StoredUser,
} from '@/domain/types'

export type UserRow = {
  id: number
  role: string
  password_hash: string
}

export type CourtRow = {
  id: number
  name: string
}

export type MaintenanceRow = {
  court_id: number
  started_on: string
}

export type ReservationRow = {
  id: number
  date_key: string
  start_time: string
  end_time: string
  court_id: number
  client: string
  deposit_cents: number | null
  note: string
  paid: boolean
  special: boolean
  series_id: number | null
  series_color_index?: number | null
  status: string
  created_by: number
  created_at: Date | string
  updated_by: number | null
  updated_at: Date | string
}

export type SeriesRow = {
  id: number
  court_id: number
  client: string
  start_date: string
  start_time: string
  weeks: number
  color_index?: number | null
  state: string
  truncated_from: string | null
  created_by: number
  created_at: Date | string
}

export function toIsoTimestamp(value: Date | string): string {
  return value instanceof Date ? value.toISOString() : new Date(value).toISOString()
}

export function mapUser(row: UserRow): StoredUser {
  return {
    id: Number(row.id),
    role: row.role as Role,
    passwordHash: row.password_hash,
  }
}

export function mapCourt(row: CourtRow): Court {
  return { id: Number(row.id), name: row.name }
}

export function mapMaintenance(row: MaintenanceRow): Maintenance {
  return {
    courtId: Number(row.court_id),
    startedOn: row.started_on,
  }
}

export function mapReservation(row: ReservationRow): Reservation {
  return {
    id: Number(row.id),
    dateKey: row.date_key,
    startTime: row.start_time,
    endTime: row.end_time,
    courtId: Number(row.court_id),
    client: row.client,
    depositCents:
      row.deposit_cents === null || row.deposit_cents === undefined
        ? null
        : Number(row.deposit_cents),
    note: row.note,
    paid: Boolean(row.paid),
    special: Boolean(row.special),
    seriesId:
      row.series_id === null || row.series_id === undefined
        ? null
        : Number(row.series_id),
    seriesColorIndex:
      row.series_color_index === null || row.series_color_index === undefined
        ? null
        : Number(row.series_color_index),
    status: row.status as Reservation['status'],
    createdBy: Number(row.created_by),
    createdAt: toIsoTimestamp(row.created_at),
    updatedBy:
      row.updated_by === null || row.updated_by === undefined
        ? null
        : Number(row.updated_by),
    updatedAt: toIsoTimestamp(row.updated_at),
  }
}

export function mapSeries(row: SeriesRow): Series {
  return {
    id: Number(row.id),
    courtId: Number(row.court_id),
    client: row.client,
    startDate: row.start_date,
    startTime: row.start_time,
    weeks: Number(row.weeks),
    colorIndex:
      row.color_index === null || row.color_index === undefined
        ? null
        : Number(row.color_index),
    state: row.state as Series['state'],
    truncatedFrom: row.truncated_from,
    createdBy: Number(row.created_by),
    createdAt: toIsoTimestamp(row.created_at),
  }
}
