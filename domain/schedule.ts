export const DAY_NAMES = [
  'Lunes',
  'Martes',
  'Miércoles',
  'Jueves',
  'Viernes',
  'Sábado',
  'Domingo',
] as const

export const BASE_HOURS = Array.from(
  { length: 6 },
  (_, index) => `${18 + index}:00`,
)

export const SERIES_WEEKS = 6

export const SPECIAL_TIMES = Array.from({ length: 21 }, (_, index) => {
  const minutes = 8 * 60 + index * 30
  return minutesToTime(minutes)
})

export interface WeekDay {
  name: string
  label: string
  dateKey: string
  isPast: boolean
  isWeekend: boolean
}

export function minutesToTime(minutes: number): string {
  const hours = Math.floor(minutes / 60)
  const rest = minutes % 60
  return `${String(hours).padStart(2, '0')}:${String(rest).padStart(2, '0')}`
}

export function timeToMinutes(time: string): number {
  const match = /^(\d{2}):(\d{2})$/.exec(time)
  if (!match) return Number.NaN
  return Number(match[1]) * 60 + Number(match[2])
}

export function formatDateKey(date: Date): string {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

export function parseDateKey(key: string): Date {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, (month || 1) - 1, day || 1)
}

export function isValidDateKey(key: string): boolean {
  if (!/^\d{4}-\d{2}-\d{2}$/.test(key)) return false
  return formatDateKey(parseDateKey(key)) === key
}

export function getTodayDateKey(): string {
  return formatDateKey(new Date())
}

export function addDaysKey(dateKey: string, days: number): string {
  const date = parseDateKey(dateKey)
  date.setDate(date.getDate() + days)
  return formatDateKey(date)
}

export function addWeeksKey(dateKey: string, weeks: number): string {
  return addDaysKey(dateKey, weeks * 7)
}

export function getWeekStartKey(dateKey: string): string {
  const date = parseDateKey(dateKey)
  const offset = (date.getDay() + 6) % 7
  date.setDate(date.getDate() - offset)
  return formatDateKey(date)
}

export function getWeekDays(
  weekStartKey: string,
  todayKey: string,
): WeekDay[] {
  const start = parseDateKey(weekStartKey)
  return DAY_NAMES.map((name, index) => {
    const date = new Date(start)
    date.setDate(start.getDate() + index)
    const dateKey = formatDateKey(date)
    return {
      name,
      label: `${date.getDate()}/${date.getMonth() + 1}`,
      dateKey,
      isPast: dateKey < todayKey,
      isWeekend: index >= 5,
    }
  })
}

export function getWeekRangeLabel(weekDays: WeekDay[]): string {
  const start = parseDateKey(weekDays[0].dateKey)
  const end = parseDateKey(weekDays[6].dateKey)
  const formatter = new Intl.DateTimeFormat('es-AR', { month: 'long' })
  const capitalize = (value: string) =>
    value.replace(/^./, (character) => character.toLocaleUpperCase('es-AR'))
  const startMonth = capitalize(formatter.format(start))
  const endMonth = capitalize(formatter.format(end))
  const startLabel =
    startMonth === endMonth
      ? `${start.getDate()}`
      : `${start.getDate()} de ${startMonth}`
  const yearLabel =
    start.getFullYear() === end.getFullYear()
      ? ''
      : ` de ${start.getFullYear()}`
  return `${startLabel} al ${end.getDate()} de ${endMonth}${yearLabel}`
}

export function getWeekdayIndex(dateKey: string): number {
  return (parseDateKey(dateKey).getDay() + 6) % 7
}

export function getDayName(dateKey: string): string {
  return DAY_NAMES[getWeekdayIndex(dateKey)]
}

export function isWeekendDateKey(dateKey: string): boolean {
  return getWeekdayIndex(dateKey) >= 5
}

export function getSpecialTimes(): string[] {
  return [...SPECIAL_TIMES]
}

export function getSpecialStartOptions(): string[] {
  return getSpecialTimes().slice(0, -1)
}

export function getSpecialEndOptions(startTime: string): string[] {
  return getSpecialTimes().filter((time) => time > startTime)
}

export function getNextSpecialTime(time: string): string {
  return getSpecialTimes().find((candidate) => candidate > time) ?? ''
}

export function seriesDates(startDateKey: string, weeks = SERIES_WEEKS): string[] {
  return Array.from({ length: weeks }, (_, index) =>
    addWeeksKey(startDateKey, index),
  )
}

export function formatLongDate(dateKey: string): string {
  return new Intl.DateTimeFormat('es-AR', { dateStyle: 'long' }).format(
    parseDateKey(dateKey),
  )
}

export function formatShortDate(dateKey: string): string {
  const date = parseDateKey(dateKey)
  return `${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()}`
}
