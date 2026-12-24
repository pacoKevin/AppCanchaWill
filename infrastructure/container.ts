import path from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import type { Pool } from 'pg'
import type { Repositories } from '@/application/ports/repositories'
import {
  NodeTokenService,
  ScryptPasswordHasher,
} from './crypto/node-security'
import { openDatabase } from './persistence/sqlite/database'
import {
  SqliteAccessCodeRepository,
  SqliteCourtRepository,
  SqliteMaintenanceRepository,
  SqlitePasswordResetRepository,
  SqliteReservationRepository,
  SqliteSeriesRepository,
  SqliteSessionRepository,
  SqliteUserRepository,
} from './persistence/sqlite/repositories'
import {
  PostgresAccessCodeRepository,
  PostgresCourtRepository,
  PostgresMaintenanceRepository,
  PostgresPasswordResetRepository,
  PostgresReservationRepository,
  PostgresSeriesRepository,
  PostgresSessionRepository,
  PostgresUserRepository,
} from './persistence/postgres/repositories'
import { createPostgresPool, usesPostgresDatabase } from './persistence/postgres/pool'
import { seedPostgresDatabase } from './persistence/postgres/seed'
import {
  AuthenticateSessionUseCase,
  CompletePasswordResetUseCase,
  LoginUseCase,
  LogoutUseCase,
  ValidatePasswordResetUseCase,
} from '@/application/use-cases/auth'
import { GetWeekAgendaUseCase } from '@/application/use-cases/agenda'
import {
  CancelReservationUseCase,
  CreateReservationUseCase,
  UpdateReservationUseCase,
} from '@/application/use-cases/reservations'
import {
  CancelSeriesUseCase,
  CreateSeriesUseCase,
  TruncateSeriesUseCase,
} from '@/application/use-cases/series'
import {
  RenameCourtsUseCase,
  ToggleMaintenanceUseCase,
} from '@/application/use-cases/courts'
import { ExportReservationsCsvUseCase } from '@/application/use-cases/export'

export function createSqliteRepositories(db: DatabaseSync): Repositories {
  return {
    users: new SqliteUserRepository(db),
    sessions: new SqliteSessionRepository(db),
    accessCodes: new SqliteAccessCodeRepository(db),
    passwordResets: new SqlitePasswordResetRepository(db),
    courts: new SqliteCourtRepository(db),
    maintenance: new SqliteMaintenanceRepository(db),
    reservations: new SqliteReservationRepository(db),
    series: new SqliteSeriesRepository(db),
  }
}

export function createPostgresRepositories(pool: Pool): Repositories {
  return {
    users: new PostgresUserRepository(pool),
    sessions: new PostgresSessionRepository(pool),
    accessCodes: new PostgresAccessCodeRepository(pool),
    passwordResets: new PostgresPasswordResetRepository(pool),
    courts: new PostgresCourtRepository(pool),
    maintenance: new PostgresMaintenanceRepository(pool),
    reservations: new PostgresReservationRepository(pool),
    series: new PostgresSeriesRepository(pool),
  }
}

export function createContainer(repositories: Repositories) {
  const {
    users,
    sessions,
    accessCodes,
    passwordResets,
    courts,
    maintenance,
    reservations,
    series,
  } = repositories

  const passwordHasher = new ScryptPasswordHasher()
  const tokenService = new NodeTokenService()
  const guardDeps = { courts, maintenance, reservations }

  return {
    login: new LoginUseCase({
      users,
      sessions,
      accessCodes,
      passwordResets,
      passwordHasher,
      tokenService,
    }),
    authenticate: new AuthenticateSessionUseCase({
      users,
      sessions,
      tokenService,
    }),
    logout: new LogoutUseCase({ sessions, tokenService }),
    validatePasswordReset: new ValidatePasswordResetUseCase({
      users,
      passwordResets,
      tokenService,
    }),
    completePasswordReset: new CompletePasswordResetUseCase({
      users,
      passwordResets,
      sessions,
      passwordHasher,
      tokenService,
    }),
    getWeekAgenda: new GetWeekAgendaUseCase({
      courts,
      maintenance,
      reservations,
    }),
    createReservation: new CreateReservationUseCase(guardDeps),
    updateReservation: new UpdateReservationUseCase(guardDeps),
    cancelReservation: new CancelReservationUseCase(reservations),
    createSeries: new CreateSeriesUseCase({ ...guardDeps, series }),
    truncateSeries: new TruncateSeriesUseCase({ series }),
    cancelSeries: new CancelSeriesUseCase({ series }),
    renameCourts: new RenameCourtsUseCase({ courts }),
    toggleMaintenance: new ToggleMaintenanceUseCase({
      courts,
      maintenance,
    }),
    exportCsv: new ExportReservationsCsvUseCase({
      courts,
      reservations,
    }),
    repositories,
  }
}

export type Container = ReturnType<typeof createContainer>

export function createSqliteContainer(db: DatabaseSync): Container {
  return createContainer(createSqliteRepositories(db))
}

async function initializeContainer(): Promise<Container> {
  if (usesPostgresDatabase()) {
    const pool = await createPostgresPool()
    await seedPostgresDatabase(pool)
    return createContainer(createPostgresRepositories(pool))
  }
  const databasePath =
    process.env.DATABASE_PATH ||
    path.join(process.cwd(), '.data', 'cancha-clara.db')
  return createSqliteContainer(openDatabase(databasePath))
}

export async function getContainer(): Promise<Container> {
  const holder = globalThis as unknown as {
    __canchaContainer?: Promise<Container>
  }
  if (!holder.__canchaContainer) {
    holder.__canchaContainer = initializeContainer().catch((error) => {
      holder.__canchaContainer = undefined
      throw error
    })
  }
  return holder.__canchaContainer
}
