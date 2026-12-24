import {
  forbiddenError,
  notFoundError,
  validationError,
} from '@/domain/errors'
import { assertCan, can } from '@/domain/permissions'
import {
  normalizeBooking,
  type RawBookingInput,
} from '@/domain/reservation-rules'
import type { Reservation, User } from '@/domain/types'
import type { ReservationRepository } from '../ports/repositories'
import {
  assertBookingAvailable,
  type BookingGuardDependencies,
} from '../services/booking-guard'

export interface RawReservationUpdate {
  id: number
  client?: string
  deposit?: unknown
  note?: string | null
  paid?: boolean
  dateKey?: string
  startTime?: string
  endTime?: string | null
  courtId?: number
}

interface ReservationDependencies extends BookingGuardDependencies {
  reservations: ReservationRepository
}

export class CreateReservationUseCase {
  constructor(private readonly deps: ReservationDependencies) {}

  async execute(actor: User, raw: RawBookingInput): Promise<Reservation> {
    assertCan(actor.role, 'reservation:create')
    const booking = normalizeBooking(raw)
    await assertBookingAvailable(this.deps, booking)
    return this.deps.reservations.create({
      ...booking,
      seriesId: null,
      createdBy: actor.id,
    })
  }
}

export class UpdateReservationUseCase {
  constructor(private readonly deps: ReservationDependencies) {}

  async execute(actor: User, raw: RawReservationUpdate): Promise<Reservation> {
    const existing = await this.deps.reservations.findById(Number(raw.id))
    if (!existing || existing.status !== 'active') {
      throw notFoundError('La reserva no existe o ya fue cancelada')
    }

    const canEditAll = can(actor.role, 'reservation:update_all')
    if (!canEditAll) {
      assertCan(actor.role, 'reservation:update_limited')
    }

    const booking = normalizeBooking({
      dateKey: raw.dateKey ?? existing.dateKey,
      startTime: raw.startTime ?? existing.startTime,
      endTime: raw.endTime ?? existing.endTime,
      courtId: raw.courtId ?? existing.courtId,
      client: raw.client ?? existing.client,
      deposit:
        raw.deposit !== undefined
          ? raw.deposit
          : depositCentsToInput(existing.depositCents),
      note: raw.note !== undefined ? raw.note : existing.note,
      paid: raw.paid !== undefined ? raw.paid : existing.paid,
      special: existing.special,
    })

    if (!existing.special) {
      if (
        booking.dateKey !== existing.dateKey ||
        booking.startTime !== existing.startTime ||
        booking.courtId !== existing.courtId
      ) {
        throw validationError(
          'No se puede cambiar el horario de una reserva común',
        )
      }
    }

    if (!canEditAll) {
      const touchedLockedFields =
        booking.client !== existing.client ||
        booking.depositCents !== existing.depositCents ||
        booking.dateKey !== existing.dateKey ||
        booking.startTime !== existing.startTime ||
        booking.endTime !== existing.endTime ||
        booking.courtId !== existing.courtId ||
        booking.special !== existing.special
      if (touchedLockedFields) {
        throw forbiddenError(
          'El operario solo puede actualizar la nota y el estado de pagado',
        )
      }
    }

    const sameSlot =
      booking.dateKey === existing.dateKey &&
      booking.startTime === existing.startTime &&
      booking.courtId === existing.courtId
    await assertBookingAvailable(this.deps, booking, {
      excludeReservationId: existing.id,
      ignoreMaintenance: sameSlot,
    })

    return this.deps.reservations.update(existing.id, {
      ...booking,
      updatedBy: actor.id,
    })
  }
}

export class CancelReservationUseCase {
  constructor(
    private readonly deps: Pick<ReservationRepository, 'findById' | 'cancel'>,
  ) {}

  async execute(actor: User, rawId: number): Promise<void> {
    assertCan(actor.role, 'reservation:cancel')
    const existing = await this.deps.findById(Number(rawId))
    if (!existing || existing.status !== 'active') {
      throw notFoundError('La reserva no existe o ya fue cancelada')
    }
    await this.deps.cancel(existing.id, actor.id, new Date().toISOString())
  }
}

function depositCentsToInput(cents: number | null): number | null {
  return cents === null ? null : cents / 100
}
