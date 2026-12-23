import { describe, expect, it } from 'vitest'
import {
  BASE_HOURS,
  addDaysKey,
  addWeeksKey,
  getNextSpecialTime,
  getSpecialStartOptions,
  getSpecialTimes,
  getWeekDays,
  getWeekRangeLabel,
  getWeekStartKey,
  isWeekendDateKey,
  seriesDates,
  timeToMinutes,
} from '@/domain/schedule'
import { AppError, isAppError } from '@/domain/errors'
import {
  formatMoney,
  parseDepositInput,
  normalizeBooking,
} from '@/domain/reservation-rules'
import { can } from '@/domain/permissions'

function expectCode(fn: () => unknown, code: string) {
  try {
    fn()
  } catch (error) {
    expect(error).toBeInstanceOf(AppError)
    expect((error as AppError).code).toBe(code)
    return
  }
  throw new Error(`Expected AppError with code ${code}`)
}

describe('schedule domain', () => {
  it('calculates Monday-based weeks and past days', () => {
    expect(getWeekStartKey('2026-12-23')).toBe('2026-12-21')
    expect(addDaysKey('2026-12-21', 6)).toBe('2026-12-27')
    expect(addWeeksKey('2026-12-23', 5)).toBe('2027-01-27')

    const days = getWeekDays('2026-12-21', '2026-12-23')
    expect(days.map((day) => day.name)).toEqual([
      'Lunes',
      'Martes',
      'Miércoles',
      'Jueves',
      'Viernes',
      'Sábado',
      'Domingo',
    ])
    expect(days.map((day) => day.dateKey)).toEqual([
      '2026-12-21',
      '2026-12-22',
      '2026-12-23',
      '2026-12-24',
      '2026-12-25',
      '2026-12-26',
      '2026-12-27',
    ])
    expect(days.map((day) => day.isPast)).toEqual([
      true,
      true,
      false,
      false,
      false,
      false,
      false,
    ])
    expect(days.map((day) => day.isWeekend)).toEqual([
      false,
      false,
      false,
      false,
      false,
      true,
      true,
    ])
    expect(getWeekRangeLabel(days)).toContain('21 al 27 de Diciembre')
  })

  it('defines fixed weekday and special time tables', () => {
    expect(BASE_HOURS).toEqual(['18:00', '19:00', '20:00', '21:00', '22:00', '23:00'])
    const specialTimes = getSpecialTimes()
    expect(specialTimes).toHaveLength(21)
    expect(specialTimes[0]).toBe('08:00')
    expect(specialTimes.at(-1)).toBe('18:00')
    expect(getSpecialStartOptions().at(-1)).toBe('17:30')
    expect(getNextSpecialTime('17:30')).toBe('18:00')
    expect(timeToMinutes('18:30')).toBe(1110)
    expect(isWeekendDateKey('2026-12-26')).toBe(true)
    expect(isWeekendDateKey('2026-12-25')).toBe(false)
  })

  it('builds six inclusive weekly series dates', () => {
    const dates = seriesDates('2026-12-23', 6)
    expect(dates).toEqual([
      '2026-12-23',
      '2026-12-30',
      '2027-01-06',
      '2027-01-13',
      '2027-01-20',
      '2027-01-27',
    ])
  })
})

describe('booking normalization and money', () => {
  it('normalizes a weekday base reservation to a one-hour interval', () => {
    const booking = normalizeBooking({
      dateKey: '2026-12-23',
      startTime: '18:00',
      courtId: 0,
      client: '  Juan Pérez  ',
      deposit: '1500',
      note: '  nota  ',
      paid: false,
      special: false,
    })
    expect(booking).toMatchObject({
      dateKey: '2026-12-23',
      startTime: '18:00',
      endTime: '19:00',
      client: 'Juan Pérez',
      note: 'nota',
      depositCents: 150000,
      special: false,
      paid: false,
    })
  })

  it('rejects base bookings outside weekdays 18-23', () => {
    expectCode(
      () =>
        normalizeBooking({
          dateKey: '2026-12-26',
          startTime: '18:00',
          courtId: 0,
          client: 'Juan',
          special: false,
        }),
      'VALIDATION',
    )
    expectCode(
      () =>
        normalizeBooking({
          dateKey: '2026-12-23',
          startTime: '17:00',
          courtId: 0,
          client: 'Juan',
          special: false,
        }),
      'VALIDATION',
    )
  })

  it('normalizes special turns with range only on weekends', () => {
    const weekday = normalizeBooking({
      dateKey: '2026-12-23',
      startTime: '14:00',
      courtId: 1,
      client: 'Ana',
      special: true,
    })
    expect(weekday.endTime).toBe('14:30')

    const weekend = normalizeBooking({
      dateKey: '2026-12-26',
      startTime: '12:00',
      endTime: '14:00',
      courtId: 1,
      client: 'Ana',
      special: true,
    })
    expect(weekend.endTime).toBe('14:00')

    expectCode(
      () =>
        normalizeBooking({
          dateKey: '2026-12-26',
          startTime: '14:00',
          endTime: '14:00',
          courtId: 1,
          client: 'Ana',
          special: true,
        }),
      'VALIDATION',
    )
    expectCode(
      () =>
        normalizeBooking({
          dateKey: '2026-12-26',
          startTime: '12:00',
          endTime: '19:00',
          courtId: 1,
          client: 'Ana',
          special: true,
        }),
      'VALIDATION',
    )
  })

  it('parses optional deposits into cents and formats them', () => {
    expect(parseDepositInput('')).toBeNull()
    expect(parseDepositInput(null)).toBeNull()
    expect(parseDepositInput('1500')).toBe(150000)
    expect(parseDepositInput('1500,5')).toBe(150050)
    expect(parseDepositInput(250)).toBe(25000)
    expect(formatMoney(150000)).toBe('$1.500')
    expect(formatMoney(150050)).toBe('$1.500,50')
    expectCode(() => parseDepositInput('-10'), 'VALIDATION')
    expectCode(() => parseDepositInput('abc'), 'VALIDATION')

    expectCode(
      () =>
        normalizeBooking({
          dateKey: '2026-12-23',
          startTime: '18:00',
          courtId: 0,
          client: '   ',
          special: false,
        }),
      'VALIDATION',
    )
  })
})

describe('permission matrix', () => {
  it('recognizes AppError structurally across bundle boundaries', () => {
    expect(isAppError(new AppError('FORBIDDEN', 'no'))).toBe(true)
    const foreign = Object.assign(new Error('no'), {
      name: 'AppError',
      code: 'FORBIDDEN',
    })
    expect(isAppError(foreign)).toBe(true)
    expect(isAppError(new Error('inesperado'))).toBe(false)
    expect(isAppError(null)).toBe(false)
    expect(isAppError({ code: 'FORBIDDEN' })).toBe(false)
  })

  it('grants admin all and limits operator to approved actions', () => {
    expect(can('admin', 'series:manage')).toBe(true)
    expect(can('admin', 'export:csv')).toBe(true)
    expect(can('admin', 'reservation:cancel')).toBe(true)
    expect(can('operator', 'agenda:view')).toBe(true)
    expect(can('operator', 'reservation:create')).toBe(true)
    expect(can('operator', 'reservation:update_limited')).toBe(true)
    expect(can('operator', 'reservation:update_all')).toBe(false)
    expect(can('operator', 'reservation:cancel')).toBe(false)
    expect(can('operator', 'series:manage')).toBe(false)
    expect(can('operator', 'maintenance:manage')).toBe(false)
    expect(can('operator', 'courts:rename')).toBe(false)
    expect(can('operator', 'export:csv')).toBe(false)
    expect(can('operator', 'reservation:copy')).toBe(false)
  })
})
