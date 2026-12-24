import type {
  Court,
  Maintenance,
  Reservation,
  Role,
  Series,
  StoredUser,
} from '@/domain/types'

export interface UserRepository {
  findByRole(role: Role): StoredUser | null
  findById(id: number): StoredUser | null
  updatePasswordHash(id: number, passwordHash: string): void
}

export interface SessionRepository {
  create(input: {
    tokenHash: string
    userId: number
    expiresAt: string
    createdAt: string
  }): void
  findValidUserId(tokenHash: string, nowIso: string): number | null
  deleteByTokenHash(tokenHash: string): void
  deleteByUserId(userId: number): void
  deleteExpired(nowIso: string): void
}

export interface AccessCodeRepository {
  consume(userId: number, code: string, usedAt: string): boolean
}

export interface PasswordResetRepository {
  create(input: {
    tokenHash: string
    userId: number
    expiresAt: string
    createdAt: string
  }): void
  findValidUserId(tokenHash: string, nowIso: string): number | null
  deleteByTokenHash(tokenHash: string): void
  deleteByUserId(userId: number): void
  deleteExpired(nowIso: string): void
}

export interface CourtRepository {
  list(): Court[]
  rename(id: number, name: string): void
}

export interface MaintenanceRepository {
  list(): Maintenance[]
  findByCourtId(courtId: number): Maintenance | null
  activate(courtId: number, startedOn: string): Maintenance
  deactivate(courtId: number): void
}

export interface NewReservation {
  dateKey: string
  startTime: string
  endTime: string
  courtId: number
  client: string
  depositCents: number | null
  note: string
  paid: boolean
  special: boolean
  seriesId?: number | null
  createdBy: number
}

export interface ReservationUpdate {
  dateKey: string
  startTime: string
  endTime: string
  courtId: number
  client: string
  depositCents: number | null
  note: string
  paid: boolean
  special: boolean
  updatedBy: number
}

export interface ReservationRepository {
  findById(id: number): Reservation | null
  create(input: NewReservation): Reservation
  update(id: number, input: ReservationUpdate): Reservation
  cancel(id: number, actorId: number, at: string): void
  listActiveByCourtAndDate(
    dateKey: string,
    courtId: number,
  ): Reservation[]
  listActiveBetween(
    startDateKey: string,
    endDateKey: string,
  ): Reservation[]
  listAllActive(): Reservation[]
}

export interface NewSeries {
  courtId: number
  client: string
  startDate: string
  startTime: string
  weeks: number
  colorIndex: number
  createdBy: number
  createdAt: string
}

export interface CreateSeriesResult {
  series: Series
  reservations: Reservation[]
}

export interface SeriesRepository {
  createWithOccurrences(input: {
    series: NewSeries
    occurrences: Omit<NewReservation, 'seriesId'>[]
  }): CreateSeriesResult
  findById(id: number): Series | null
  truncate(
    id: number,
    fromDateKey: string,
    actorId: number,
    at: string,
  ): void
  cancel(id: number, actorId: number, at: string): void
  count(): number
}
