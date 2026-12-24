import { notFoundError, validationError } from '@/domain/errors'
import { assertCan } from '@/domain/permissions'
import { getTodayDateKey } from '@/domain/schedule'
import type { Court, User } from '@/domain/types'
import type {
  CourtRepository,
  MaintenanceRepository,
} from '../ports/repositories'

const MAX_COURT_NAME_LENGTH = 60

export class RenameCourtsUseCase {
  constructor(private readonly deps: { courts: CourtRepository }) {}

  async execute(actor: User, rawNames: unknown): Promise<Court[]> {
    assertCan(actor.role, 'courts:rename')
    const courts = await this.deps.courts.list()
    if (!Array.isArray(rawNames) || rawNames.length !== courts.length) {
      throw validationError(
        `Se deben configurar exactamente ${courts.length} canchas`,
      )
    }
    const names = rawNames.map((rawName, index) => {
      if (typeof rawName !== 'string') {
        throw validationError(`El nombre de la cancha ${index + 1} no es válido`)
      }
      const name = rawName.trim()
      if (!name) {
        throw validationError(
          `El nombre de la cancha ${index + 1} es obligatorio`,
        )
      }
      if (name.length > MAX_COURT_NAME_LENGTH) {
        throw validationError(
          `El nombre de la cancha no puede superar los ${MAX_COURT_NAME_LENGTH} caracteres`,
        )
      }
      return name
    })
    for (const [index, name] of names.entries()) {
      await this.deps.courts.rename(courts[index].id, name)
    }
    return this.deps.courts.list()
  }
}

export interface MaintenanceToggleResult {
  active: boolean
  court: Court
  startedOn: string | null
}

export class ToggleMaintenanceUseCase {
  constructor(
    private readonly deps: {
      courts: CourtRepository
      maintenance: MaintenanceRepository
    },
  ) {}

  async execute(
    actor: User,
    rawCourtId: number,
  ): Promise<MaintenanceToggleResult> {
    assertCan(actor.role, 'maintenance:manage')
    const court = (await this.deps.courts.list()).find(
      (item) => item.id === Number(rawCourtId),
    )
    if (!court) {
      throw notFoundError('La cancha seleccionada no existe')
    }

    const current = await this.deps.maintenance.findByCourtId(court.id)
    if (current) {
      await this.deps.maintenance.deactivate(court.id)
      return { active: false, court, startedOn: null }
    }
    const startedOn = getTodayDateKey()
    await this.deps.maintenance.activate(court.id, startedOn)
    return { active: true, court, startedOn }
  }
}
