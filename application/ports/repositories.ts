import type {
  Court,
  Maintenance,
  Reservation,
  Role,
  Series,
  StoredUser,
} from '@/domain/types'

export interface UserRepository {
  findByRole(role: Role): Promise<StoredUser | null>
  findById(id: number): Promise<StoredUser | null>
  updatePasswordHash(id: number, passwordHash: string): Promise<void>
}

export interface SessionRepository {
  create(input: {
    tokenHash: string
    userId: number
    expiresAt: string
    createdAt: string
  }): Promise<void>
  findValidUserId(tokenHash: string, nowIso: string): Promise<number | null>
  deleteByTokenHash(tokenHash: string): Promise<void>
  deleteByUserId(userId: number): Promise<void>
  deleteExpired(nowIso: string): Promise<void>
}

export interface AccessCodeRepository {
  consume(userId: number, code: string, usedAt: string): Promise<boolean>
}

export interface PasswordResetRepository {
  create(input: {
    tokenHash: string
    userId: number
    expiresAt: string
    createdAt: string
  }): Promise<void>
  findValidUserId(tokenHash: string, nowIso: string): Promise<number | null>
  deleteByTokenHash(tokenHash: string): Promise<void>
  deleteByUserId(userId: number): Promise<void>
  deleteExpired(nowIso: string): Promise<void>
}

export interface CourtRepository {
  list(): Promise<Court[]>
  rename(id: number, name: string): Promise<void>
}

export interface MaintenanceRepository {
  list(): Promise<Maintenance[]>
  findByCourtId(courtId: number): Promise<Maintenance | null>
  activate(courtId: number, startedOn: string): Promise<Maintenance>
  deactivate(courtId: number): Promise<void>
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
  findById(id: number): Promise<Reservation | null>
  create(input: NewReservation): Promise<Reservation>
  update(id: number, input: ReservationUpdate): Promise<Reservation>
  cancel(id: number, actorId: number, at: string): Promise<void>
  listActiveByCourtAndDate(
    dateKey: string,
    courtId: number,
  ): Promise<Reservation[]>
  listActiveBetween(
    startDateKey: string,
    endDateKey: string,
  ): Promise<Reservation[]>
  listAllActive(): Promise<Reservation[]>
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
  }): Promise<CreateSeriesResult>
  findById(id: number): Promise<Series | null>
  truncate(
    id: number,
    fromDateKey: string,
    actorId: number,
    at: string,
  ): Promise<void>
  cancel(id: number, actorId: number, at: string): Promise<void>
  count(): Promise<number>
}

export interface Repositories {
  users: UserRepository
  sessions: SessionRepository
  accessCodes: AccessCodeRepository
  passwordResets: PasswordResetRepository
  courts: CourtRepository
  maintenance: MaintenanceRepository
  reservations: ReservationRepository
  series: SeriesRepository
}
