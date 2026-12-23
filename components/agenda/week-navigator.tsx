'use client'

import { useRouter } from 'next/navigation'
import { ChevronLeft, ChevronRight } from 'lucide-react'
import { addDaysKey } from '@/domain/schedule'

interface WeekNavigatorProps {
  weekStartKey: string
  rangeLabel: string
  isCurrentWeek: boolean
}

export function WeekNavigator({
  weekStartKey,
  rangeLabel,
  isCurrentWeek,
}: WeekNavigatorProps) {
  const router = useRouter()

  function goToWeek(offsetWeeks: number) {
    const target = addDaysKey(weekStartKey, offsetWeeks * 7)
    router.push(`/agenda?week=${target}`)
  }

  return (
    <div
      className={`week-picker ${isCurrentWeek ? 'week-picker-current' : ''}`}
      role="group"
      aria-label="Navegar semanas"
    >
      <button
        type="button"
        aria-label="Semana anterior"
        onClick={() => goToWeek(-1)}
      >
        <ChevronLeft size={17} />
      </button>
      <span aria-live="polite">
        {rangeLabel}
        {isCurrentWeek && <small>Semana actual</small>}
      </span>
      <button
        type="button"
        aria-label="Semana siguiente"
        onClick={() => goToWeek(1)}
      >
        <ChevronRight size={17} />
      </button>
    </div>
  )
}
