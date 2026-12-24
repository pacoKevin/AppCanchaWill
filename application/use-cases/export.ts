import { assertCan } from '@/domain/permissions'
import { formatMoney } from '@/domain/reservation-rules'
import {
  formatShortDate,
  getDayName,
  getTodayDateKey,
} from '@/domain/schedule'
import type { User } from '@/domain/types'
import type {
  CourtRepository,
  ReservationRepository,
} from '../ports/repositories'

export interface CsvExportResult {
  filename: string
  content: string
}

export class ExportReservationsCsvUseCase {
  constructor(
    private readonly deps: {
      courts: CourtRepository
      reservations: ReservationRepository
    },
  ) {}

  async execute(actor: User): Promise<CsvExportResult> {
    assertCan(actor.role, 'export:csv')

    const [courts, activeReservations] = await Promise.all([
      this.deps.courts.list(),
      this.deps.reservations.listAllActive(),
    ])
    const courtNames = new Map(
      courts.map((court) => [court.id, court.name]),
    )
    const reservations = [...activeReservations].sort(
      (a, b) =>
        a.dateKey.localeCompare(b.dateKey) ||
        a.startTime.localeCompare(b.startTime) ||
        a.courtId - b.courtId,
    )

    const rows: string[][] = [
      ['Día', 'Horario', 'Cancha', 'Cliente', 'Seña', 'Pagado', 'Nota'],
    ]
    for (const reservation of reservations) {
      rows.push([
        `${getDayName(reservation.dateKey)} ${formatShortDate(reservation.dateKey)}`,
        reservation.special
          ? `${reservation.startTime}-${reservation.endTime}`
          : reservation.startTime,
        courtNames.get(reservation.courtId) ??
          `Cancha ${reservation.courtId + 1}`,
        reservation.client,
        reservation.depositCents === null
          ? 'Sin seña'
          : formatMoney(reservation.depositCents),
        reservation.paid ? 'Sí' : 'No',
        reservation.note,
      ])
    }

    const csv = rows
      .map((row) =>
        row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(';'),
      )
      .join('\n')

    return {
      filename: `reservas-${getTodayDateKey()}.csv`,
      content: `\uFEFF${csv}`,
    }
  }
}
