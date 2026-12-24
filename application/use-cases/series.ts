import {
  AppError,
  conflictError,
  notFoundError,
  validationError,
} from '@/domain/errors'
import { assertCan } from '@/domain/permissions'
import {
  normalizeBooking,
  normalizeSeriesColor,
  type RawBookingInput,
} from '@/domain/reservation-rules'
import {
  SERIES_WEEKS,
  formatShortDate,
  isValidDateKey,
  seriesDates,
} from '@/domain/schedule'
import type { User } from '@/domain/types'
import type {
  CreateSeriesResult,
  SeriesRepository,
} from '../ports/repositories'
import {
  assertBookingAvailable,
  getCourtOrThrow,
  type BookingGuardDependencies,
} from '../services/booking-guard'

interface SeriesDependencies extends BookingGuardDependencies {
  series: SeriesRepository
}

export class CreateSeriesUseCase {
  constructor(private readonly deps: SeriesDependencies) {}

  async execute(actor: User, raw: RawBookingInput): Promise<CreateSeriesResult> {
    assertCan(actor.role, 'series:manage')
    const booking = normalizeBooking(raw)
    const colorIndex = normalizeSeriesColor(raw.seriesColor)
    if (booking.special) {
      throw validationError(
        'Los turnos especiales no se pueden repetir semanalmente',
      )
    }
    await getCourtOrThrow(this.deps.courts, booking.courtId)

    const dates = seriesDates(booking.dateKey, SERIES_WEEKS)
    const conflicts: string[] = []
    for (const dateKey of dates) {
      try {
        await assertBookingAvailable(this.deps, { ...booking, dateKey })
      } catch (error) {
        if (error instanceof AppError && error.code === 'CONFLICT') {
          conflicts.push(`${formatShortDate(dateKey)}: ${error.message}`)
          continue
        }
        throw error
      }
    }
    if (conflicts.length > 0) {
      throw conflictError(
        `No se pudo crear la serie. ${conflicts.join('; ')}`,
      )
    }

    const now = new Date().toISOString()
    return this.deps.series.createWithOccurrences({
      series: {
        courtId: booking.courtId,
        client: booking.client,
        startDate: booking.dateKey,
        startTime: booking.startTime,
        weeks: SERIES_WEEKS,
        colorIndex,
        createdBy: actor.id,
        createdAt: now,
      },
      occurrences: dates.map((dateKey, index) => ({
        dateKey,
        startTime: booking.startTime,
        endTime: booking.endTime,
        courtId: booking.courtId,
        client: booking.client,
        depositCents: index === 0 ? booking.depositCents : null,
        note: index === 0 ? booking.note : '',
        paid: index === 0 ? booking.paid : false,
        special: false,
        createdBy: actor.id,
      })),
    })
  }
}

export class TruncateSeriesUseCase {
  constructor(private readonly deps: { series: SeriesRepository }) {}

  async execute(
    actor: User,
    input: { seriesId: number; fromDateKey: string },
  ): Promise<void> {
    assertCan(actor.role, 'series:manage')
    const series = await this.deps.series.findById(Number(input.seriesId))
    if (!series) throw notFoundError('La serie no existe')
    if (series.state === 'cancelled') {
      throw conflictError('La serie ya está cancelada')
    }
    if (!isValidDateKey(input.fromDateKey)) {
      throw validationError('La fecha de corte no es válida')
    }
    await this.deps.series.truncate(
      series.id,
      input.fromDateKey,
      actor.id,
      new Date().toISOString(),
    )
  }
}

export class CancelSeriesUseCase {
  constructor(private readonly deps: { series: SeriesRepository }) {}

  async execute(actor: User, rawSeriesId: number): Promise<void> {
    assertCan(actor.role, 'series:manage')
    const series = await this.deps.series.findById(Number(rawSeriesId))
    if (!series) throw notFoundError('La serie no existe')
    if (series.state === 'cancelled') {
      throw conflictError('La serie ya está cancelada')
    }
    await this.deps.series.cancel(
      series.id,
      actor.id,
      new Date().toISOString(),
    )
  }
}
