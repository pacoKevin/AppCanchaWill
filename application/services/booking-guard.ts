import { conflictError, notFoundError } from '@/domain/errors'
import { intervalsOverlap } from '@/domain/reservation-rules'
import { formatLongDate } from '@/domain/schedule'
import type { NormalizedBooking } from '@/domain/reservation-rules'
import type { Court } from '@/domain/types'
import type {
  CourtRepository,
  MaintenanceRepository,
  ReservationRepository,
} from '../ports/repositories'

export interface BookingGuardDependencies {
  courts: CourtRepository
  maintenance: MaintenanceRepository
  reservations: ReservationRepository
}

export async function getCourtOrThrow(
  courts: CourtRepository,
  courtId: number,
): Promise<Court> {
  const court = (await courts.list()).find((item) => item.id === courtId)
  if (!court) {
    throw notFoundError('La cancha seleccionada no existe')
  }
  return court
}

export async function assertBookingAvailable(
  deps: BookingGuardDependencies,
  booking: NormalizedBooking,
  options: {
    excludeReservationId?: number
    ignoreMaintenance?: boolean
  } = {},
): Promise<void> {
  const court = await getCourtOrThrow(deps.courts, booking.courtId)

  if (!options.ignoreMaintenance) {
    const maintenance = await deps.maintenance.findByCourtId(booking.courtId)
    if (maintenance) {
      throw conflictError(
        `${court.name} está en mantenimiento desde el ${formatLongDate(maintenance.startedOn)}`,
      )
    }
  }

  const activeReservations = await deps.reservations.listActiveByCourtAndDate(
    booking.dateKey,
    booking.courtId,
  )
  const conflicts = activeReservations
    .filter((reservation) => reservation.id !== options.excludeReservationId)
    .some((reservation) =>
      intervalsOverlap(
        booking.startTime,
        booking.endTime,
        reservation.startTime,
        reservation.endTime,
      ),
    )

  if (conflicts) {
    throw conflictError('Ese horario ya tiene una reserva')
  }
}
