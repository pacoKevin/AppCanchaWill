'use client'

import { Expand, Minimize2 } from 'lucide-react'
import type { Court, Maintenance, Reservation } from '@/domain/types'
import { AgendaSlot } from './agenda-slot'
import {
  createSlotDescriptor,
  type AgendaGroup,
} from './agenda-rows'
import { slotBookingKey, type SlotDescriptor } from './agenda-types'

interface MobileAgendaProps {
  groups: AgendaGroup[]
  courts: Court[]
  activeCourtId: number
  onSelectCourt: (courtId: number) => void
  reservationsByKey: Map<string, Reservation>
  maintenanceByCourt: Map<number, Maintenance>
  copiedActive: boolean
  showFullWeek: boolean
  canTogglePastDays: boolean
  onToggleShowFullWeek: () => void
  onSlotClick: (slot: SlotDescriptor) => void
}

export function MobileAgenda({
  groups,
  courts,
  activeCourtId,
  onSelectCourt,
  reservationsByKey,
  maintenanceByCourt,
  copiedActive,
  showFullWeek,
  canTogglePastDays,
  onToggleShowFullWeek,
  onSlotClick,
}: MobileAgendaProps) {
  const activeCourtIndex = Math.max(
    0,
    courts.findIndex((court) => court.id === activeCourtId),
  )
  const activeCourt = courts[activeCourtIndex]
  if (!activeCourt) return null

  return (
    <div className="mobile-courts">
      <div
        className="mobile-court-chips"
        role="group"
        aria-label="Seleccionar cancha"
      >
        {courts.map((court, index) => (
          <button
            key={court.id}
            type="button"
            className={`mobile-court-chip mobile-court-chip-${index}`}
            aria-pressed={court.id === activeCourt.id}
            onClick={() => onSelectCourt(court.id)}
          >
            {court.name}
          </button>
        ))}
      </div>

      <div className="mobile-court-table-frame">
        <table
          className={`mobile-court-table mobile-court-table-${activeCourtIndex}`}
          aria-label={`Agenda de ${activeCourt.name}`}
        >
          <colgroup>
            <col className="mobile-day-col" />
            <col className="mobile-hour-col" />
            <col className="mobile-booking-col" />
          </colgroup>
          <thead>
            <tr>
              <th scope="col">Día</th>
              <th scope="colgroup" colSpan={2} className="mobile-turn-heading">
                <div className="mobile-turn-heading-inner">
                  <span>Turno</span>
                  {canTogglePastDays && (
                    <button
                      type="button"
                      onClick={onToggleShowFullWeek}
                      aria-label={
                        showFullWeek
                          ? 'Ocultar días pasados'
                          : 'Ver semana completa'
                      }
                    >
                      {showFullWeek ? (
                        <Minimize2 size={14} />
                      ) : (
                        <Expand size={14} />
                      )}
                      <span>
                        {showFullWeek ? 'Ocultar' : 'Semana completa'}
                      </span>
                    </button>
                  )}
                </div>
              </th>
            </tr>
          </thead>
          <tbody>
            {groups.flatMap((group, groupIndex) =>
              group.rows.map((row, rowIndex) => {
                const isFirstDayRow = rowIndex === 0
                const slot = createSlotDescriptor(group, row, activeCourt)
                const booking = row.placeholder
                  ? undefined
                  : reservationsByKey.get(
                      slotBookingKey(
                        group.day.dateKey,
                        row.time,
                        activeCourt.id,
                      ),
                    )
                const maintenance = maintenanceByCourt.get(activeCourt.id)
                return (
                  <tr
                    key={`${group.day.dateKey}-${row.placeholder ? 'placeholder' : row.time}-${rowIndex}`}
                    className={isFirstDayRow && groupIndex > 0 ? 'day-start' : ''}
                  >
                    {isFirstDayRow && (
                      <th
                        className="day-cell"
                        scope="rowgroup"
                        rowSpan={group.rows.length}
                      >
                        <span className="day-name">{group.day.name}</span>
                        <small className="day-date">{group.day.label}</small>
                      </th>
                    )}
                    <th className="time-cell" scope="row">
                      {row.placeholder ? 'Especial' : row.time}
                    </th>
                    <td>
                      <AgendaSlot
                        slot={slot}
                        booking={booking}
                        maintenance={maintenance}
                        copiedActive={copiedActive}
                        onClick={() => onSlotClick(slot)}
                      />
                    </td>
                  </tr>
                )
              }),
            )}
          </tbody>
        </table>
      </div>
    </div>
  )
}
