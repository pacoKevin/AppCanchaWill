import type {
  Court,
  Maintenance,
  Reservation,
  Role,
  Series,
  StoredUser,
} from '@/domain/types'

export interface UserRow {
  id: number
  role: string
  password_hash: string
}

export interface CourtRow {
  id: number
  name: string
}

export interface MaintenanceRow {
  court_id: number
  started_on: string
}

export interface ReservationRow {
  id: number
  date_key: string
  start_time: string
  end_time: string
  court_id: number
  client: string
  deposit_cents: number | null
  note: string
  paid: number
  special: number
  series_id: number | null
  series_color_index?: number | null
  status: string
  created_by: number
  created_at: string
  updated_by: number | null
  updated_at: string
}

export interface SeriesRow {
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
  created_at: string
}

export function mapCourt(row: CourtRow): Court {
  return { id: Number(row.id), name: row.name }
}

export function mapUser(row: UserRow): StoredUser {
  return {
    id: Number(row.id),
    role: row.role as Role,
    passwordHash: row.password_hash,
  }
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
    paid: Number(row.paid) === 1,
    special: Number(row.special) === 1,
    seriesId:
      row.series_id === null || row.series_id === undefined
        ? null
        : Number(row.series_id),
    seriesColorIndex:
      row.series_color_index === null ||
      row.series_color_index === undefined
        ? null
        : Number(row.series_color_index),
    status: row.status as Reservation['status'],
    createdBy: Number(row.created_by),
    createdAt: row.created_at,
    updatedBy:
      row.updated_by === null || row.updated_by === undefined
        ? null
        : Number(row.updated_by),
    updatedAt: row.updated_at,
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
    createdAt: row.created_at,
  }
}
