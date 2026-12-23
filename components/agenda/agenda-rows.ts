import { BASE_HOURS, type WeekDay } from '@/domain/schedule'
import type { Court, Reservation } from '@/domain/types'
import type { SlotDescriptor } from './agenda-types'

export interface AgendaRow {
  time: string
  placeholder: boolean
  specialOnly: boolean
}

export interface AgendaGroup {
  dayIndex: number
  day: WeekDay
  rows: AgendaRow[]
}

interface BuildAgendaGroupsInput {
  weekDays: WeekDay[]
  reservations: Reservation[]
  isCurrentWeek: boolean
  showFullWeek: boolean
}

export function buildAgendaGroups({
  weekDays,
  reservations,
  isCurrentWeek,
  showFullWeek,
}: BuildAgendaGroupsInput): AgendaGroup[] {
  const specialTimesByDate = new Map<string, Set<string>>()
  for (const reservation of reservations) {
    if (!reservation.special) continue
    const times = specialTimesByDate.get(reservation.dateKey) ?? new Set<string>()
    times.add(reservation.startTime)
    specialTimesByDate.set(reservation.dateKey, times)
  }

  const groups: AgendaGroup[] = []
  weekDays.forEach((day, dayIndex) => {
    if (isCurrentWeek && day.isPast && !showFullWeek) return
    const specialTimes = [...(specialTimesByDate.get(day.dateKey) ?? [])].sort()
    if (day.isWeekend) {
      groups.push({
        dayIndex,
        day,
        rows: [
          ...specialTimes.map((time) => ({
            time,
            placeholder: false,
            specialOnly: true,
          })),
          { time: '', placeholder: true, specialOnly: true },
        ],
      })
      return
    }
    const times = [...new Set([...BASE_HOURS, ...specialTimes])].sort()
    groups.push({
      dayIndex,
      day,
      rows: times.map((time) => ({
        time,
        placeholder: false,
        specialOnly: !BASE_HOURS.includes(time),
      })),
    })
  })
  return groups
}

export function createSlotDescriptor(
  group: AgendaGroup,
  row: AgendaRow,
  court: Court,
): SlotDescriptor {
  return {
    dateKey: group.day.dateKey,
    dayIndex: group.dayIndex,
    dayName: group.day.name,
    dayLabel: group.day.label,
    time: row.placeholder ? '' : row.time,
    placeholder: row.placeholder,
    specialOnly: row.specialOnly,
    courtId: court.id,
    courtName: court.name,
  }
}
