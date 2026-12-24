export type Role = 'admin' | 'operator'

export const ROLE_LABELS: Record<Role, string> = {
  admin: 'Administrador',
  operator: 'Operador',
}

export type ReservationStatus = 'active' | 'cancelled'
export type SeriesState = 'active' | 'truncated' | 'cancelled'

export interface User {
  id: number
  role: Role
}

export interface StoredUser extends User {
  passwordHash: string
}

export interface Court {
  id: number
  name: string
}

export interface Reservation {
  id: number
  dateKey: string
  startTime: string
  endTime: string
  courtId: number
  client: string
  depositCents: number | null
  note: string
  paid: boolean
  special: boolean
  seriesId: number | null
  seriesColorIndex: number | null
  status: ReservationStatus
  createdBy: number
  createdAt: string
  updatedBy: number | null
  updatedAt: string
}

export interface Series {
  id: number
  courtId: number
  client: string
  startDate: string
  startTime: string
  weeks: number
  colorIndex: number | null
  state: SeriesState
  truncatedFrom: string | null
  createdBy: number
  createdAt: string
}

export interface Maintenance {
  courtId: number
  startedOn: string
}
