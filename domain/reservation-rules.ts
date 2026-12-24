import { validationError } from './errors'
import {
  BASE_HOURS,
  getNextSpecialTime,
  getSpecialEndOptions,
  getSpecialStartOptions,
  isWeekendDateKey,
  isValidDateKey,
  minutesToTime,
  timeToMinutes,
} from './schedule'

export interface RawBookingInput {
  dateKey: string
  startTime: string
  courtId: number
  client: string
  deposit?: unknown
  note?: unknown
  paid?: unknown
  special?: unknown
  endTime?: unknown
  seriesColor?: unknown
}

export const SERIES_COLOR_COUNT = 10

export function normalizeSeriesColor(raw: unknown): number {
  if (raw === undefined || raw === null) return 0
  const colorIndex = Number(raw)
  if (
    !Number.isInteger(colorIndex) ||
    colorIndex < 0 ||
    colorIndex >= SERIES_COLOR_COUNT
  ) {
    throw validationError('El color de la serie no es válido')
  }
  return colorIndex
}

export interface NormalizedBooking {
  dateKey: string
  startTime: string
  endTime: string
  courtId: number
  client: string
  depositCents: number | null
  note: string
  paid: boolean
  special: boolean
}

const MAX_CLIENT_LENGTH = 80
const MAX_NOTE_LENGTH = 180
const MAX_DEPOSIT_VALUE = 10_000_000

export function parseDepositInput(raw: unknown): number | null {
  if (raw === null || raw === undefined) return null
  if (typeof raw === 'number') {
    if (!Number.isFinite(raw) || raw < 0 || raw > MAX_DEPOSIT_VALUE) {
      throw validationError('La seña debe ser un monto válido')
    }
    return Math.round(raw * 100)
  }
  if (typeof raw !== 'string') {
    throw validationError('La seña debe ser un monto válido')
  }
  const trimmed = raw.trim()
  if (!trimmed) return null
  const normalized = trimmed.replace(',', '.')
  if (!/^\d+(\.\d{1,2})?$/.test(normalized)) {
    throw validationError('La seña debe ser un monto válido')
  }
  const value = Number(normalized)
  if (!Number.isFinite(value) || value > MAX_DEPOSIT_VALUE) {
    throw validationError('La seña debe ser un monto válido')
  }
  return Math.round(value * 100)
}

export function formatMoney(cents: number): string {
  const abs = Math.abs(Math.round(cents))
  const whole = Math.floor(abs / 100)
  const fraction = abs % 100
  const wholeLabel = String(whole).replace(/\B(?=(\d{3})+(?!\d))/g, '.')
  const fractionLabel = fraction
    ? `,${String(fraction).padStart(2, '0')}`
    : ''
  return `${cents < 0 ? '-' : ''}$${wholeLabel}${fractionLabel}`
}

export function normalizeClient(raw: unknown): string {
  if (typeof raw !== 'string') {
    throw validationError('El nombre del cliente es obligatorio')
  }
  const client = raw.trim()
  if (!client) {
    throw validationError('El nombre del cliente es obligatorio')
  }
  if (client.length > MAX_CLIENT_LENGTH) {
    throw validationError(
      `El nombre del cliente no puede superar los ${MAX_CLIENT_LENGTH} caracteres`,
    )
  }
  return client
}

export function normalizeNote(raw: unknown): string {
  if (raw === null || raw === undefined) return ''
  if (typeof raw !== 'string') {
    throw validationError('La nota no es válida')
  }
  const note = raw.trim()
  if (note.length > MAX_NOTE_LENGTH) {
    throw validationError(
      `La nota no puede superar los ${MAX_NOTE_LENGTH} caracteres`,
    )
  }
  return note
}

function normalizeCourtId(raw: unknown): number {
  const courtId = Number(raw)
  if (!Number.isInteger(courtId) || courtId < 0) {
    throw validationError('La cancha seleccionada no es válida')
  }
  return courtId
}

function normalizeSpecial(raw: RawBookingInput): {
  startTime: string
  endTime: string
} {
  const startTime = typeof raw.startTime === 'string' ? raw.startTime : ''
  if (!getSpecialStartOptions().includes(startTime)) {
    throw validationError('El horario del turno especial no es válido')
  }
  if (isWeekendDateKey(raw.dateKey)) {
    const endTime = typeof raw.endTime === 'string' ? raw.endTime : ''
    if (timeToMinutes(endTime) <= timeToMinutes(startTime)) {
      throw validationError('La hora hasta debe ser posterior a la hora desde')
    }
    if (!getSpecialEndOptions(startTime).includes(endTime)) {
      throw validationError('El horario del turno especial no es válido')
    }
    return { startTime, endTime }
  }
  const endTime = getNextSpecialTime(startTime)
  if (!endTime) {
    throw validationError('El horario del turno especial no es válido')
  }
  return { startTime, endTime }
}

export function normalizeBooking(raw: RawBookingInput): NormalizedBooking {
  if (!raw || typeof raw.dateKey !== 'string' || !isValidDateKey(raw.dateKey)) {
    throw validationError('La fecha no es válida')
  }
  const courtId = normalizeCourtId(raw.courtId)
  const client = normalizeClient(raw.client)
  const note = normalizeNote(raw.note)
  const depositCents = parseDepositInput(raw.deposit)
  const paid = Boolean(raw.paid)
  const special = Boolean(raw.special)

  if (special) {
    const { startTime, endTime } = normalizeSpecial(raw)
    return {
      dateKey: raw.dateKey,
      startTime,
      endTime,
      courtId,
      client,
      depositCents,
      note,
      paid,
      special,
    }
  }

  if (isWeekendDateKey(raw.dateKey)) {
    throw validationError('Los fines de semana solo admiten turnos especiales')
  }
  const startTime = typeof raw.startTime === 'string' ? raw.startTime : ''
  if (!BASE_HOURS.includes(startTime)) {
    throw validationError('El horario seleccionado no es válido')
  }
  return {
    dateKey: raw.dateKey,
    startTime,
    endTime: minutesToTime(timeToMinutes(startTime) + 60),
    courtId,
    client,
    depositCents,
    note,
    paid,
    special,
  }
}

export function intervalsOverlap(
  aStart: string,
  aEnd: string,
  bStart: string,
  bEnd: string,
): boolean {
  return (
    timeToMinutes(aStart) < timeToMinutes(bEnd) &&
    timeToMinutes(bStart) < timeToMinutes(aEnd)
  )
}
