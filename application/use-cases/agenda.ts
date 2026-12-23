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

  execute(actor: User, rawWeek?: string | null): AgendaView {
    assertCan(actor.role, 'agenda:view')

    const todayKey = getTodayDateKey()
    const weekStartKey =
      rawWeek && isValidDateKey(rawWeek)
        ? getWeekStartKey(rawWeek)
        : getWeekStartKey(todayKey)
    const weekDays = getWeekDays(weekStartKey, todayKey)

    return {
      weekStartKey,
      weekDays,
      rangeLabel: getWeekRangeLabel(weekDays),
      isCurrentWeek: weekStartKey === getWeekStartKey(todayKey),
      todayKey,
      courts: this.deps.courts.list(),
      maintenance: this.deps.maintenance.list(),
      reservations: this.deps.reservations.listActiveBetween(
        weekStartKey,
        weekDays[6].dateKey,
      ),
    }
  }
}
