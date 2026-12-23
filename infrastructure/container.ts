import path from 'node:path'
import type { DatabaseSync } from 'node:sqlite'
import {
  NodeTokenService,
  ScryptPasswordHasher,
} from './crypto/node-security'
import { openDatabase } from './persistence/sqlite/database'
import {
  SqliteCourtRepository,
  SqliteMaintenanceRepository,
  SqliteReservationRepository,
  SqliteSeriesRepository,
  SqliteSessionRepository,
  SqliteUserRepository,
} from './persistence/sqlite/repositories'
import {
  AuthenticateSessionUseCase,
  LoginUseCase,
  LogoutUseCase,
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

export function createContainer(db: DatabaseSync) {
  const users = new SqliteUserRepository(db)
  const sessions = new SqliteSessionRepository(db)
  const courts = new SqliteCourtRepository(db)
  const maintenance = new SqliteMaintenanceRepository(db)
  const reservations = new SqliteReservationRepository(db)
  const series = new SqliteSeriesRepository(db)

  const passwordHasher = new ScryptPasswordHasher()
  const tokenService = new NodeTokenService()
  const guardDeps = { courts, maintenance, reservations }

  return {
    login: new LoginUseCase({
      users,
      sessions,
      passwordHasher,
      tokenService,
    }),
    authenticate: new AuthenticateSessionUseCase({
      users,
      sessions,
      tokenService,
    }),
    logout: new LogoutUseCase({ sessions, tokenService }),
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
    repositories: {
      users,
      sessions,
      courts,
      maintenance,
      reservations,
      series,
    },
  }
}

export type Container = ReturnType<typeof createContainer>

export function getContainer(): Container {
  const holder = globalThis as unknown as {
    __canchaContainer?: Container
  }
  if (!holder.__canchaContainer) {
    const databasePath =
      process.env.DATABASE_PATH ||
      path.join(process.cwd(), '.data', 'cancha-clara.db')
    holder.__canchaContainer = createContainer(openDatabase(databasePath))
  }
  return holder.__canchaContainer
}
