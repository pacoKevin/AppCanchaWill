import { assertCan } from '@/domain/permissions'
import {
  getTodayDateKey,
  getWeekDays,
  getWeekRangeLabel,
  getWeekStartKey,
  isValidDateKey,
  type WeekDay,
} from '@/domain/schedule'
import type { Court, Maintenance, Reservation, User } from '@/domain/types'
import type {
  CourtRepository,
  MaintenanceRepository,
  ReservationRepository,
} from '../ports/repositories'

export interface AgendaView {
  weekStartKey: string
  weekDays: WeekDay[]
  rangeLabel: string
  isCurrentWeek: boolean
  todayKey: string
  courts: Court[]
  maintenance: Maintenance[]
  reservations: Reservation[]
}

export class GetWeekAgendaUseCase {
  constructor(
    private readonly deps: {
      courts: CourtRepository
      maintenance: MaintenanceRepository
      reservations: ReservationRepository
    },
  ) {}

  async execute(actor: User, rawWeek?: string | null): Promise<AgendaView> {
    assertCan(actor.role, 'agenda:view')

    const todayKey = getTodayDateKey()
    const weekStartKey =
      rawWeek && isValidDateKey(rawWeek)
        ? getWeekStartKey(rawWeek)
        : getWeekStartKey(todayKey)
    const weekDays = getWeekDays(weekStartKey, todayKey)
    const [courts, maintenance, reservations] = await Promise.all([
      this.deps.courts.list(),
      this.deps.maintenance.list(),
      this.deps.reservations.listActiveBetween(
        weekStartKey,
        weekDays[6].dateKey,
      ),
    ])

    return {
      weekStartKey,
      weekDays,
      rangeLabel: getWeekRangeLabel(weekDays),
      isCurrentWeek: weekStartKey === getWeekStartKey(todayKey),
      todayKey,
      courts,
      maintenance,
      reservations,
    }
  }
}
