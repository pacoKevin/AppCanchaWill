'use client'

import { Expand, Minimize2 } from 'lucide-react'
import type { Court, Maintenance, Reservation } from '@/domain/types'
import { AgendaSlot } from './agenda-slot'
import {
  createSlotDescriptor,
  type AgendaGroup,
} from './agenda-rows'
import { slotBookingKey, type SlotDescriptor } from './agenda-types'

interface AgendaTableProps {
  groups: AgendaGroup[]
  courts: Court[]
  reservationsByKey: Map<string, Reservation>
  maintenanceByCourt: Map<number, Maintenance>
  copiedActive: boolean
  showFullWeek: boolean
  canTogglePastDays: boolean
  onToggleShowFullWeek: () => void
  onSlotClick: (slot: SlotDescriptor) => void
}

export function AgendaTable({
  groups,
  courts,
  reservationsByKey,
  maintenanceByCourt,
  copiedActive,
  showFullWeek,
  canTogglePastDays,
  onToggleShowFullWeek,
  onSlotClick,
}: AgendaTableProps) {
  return (
    <div className="schedule-frame">
      <div
        className="schedule-scroll"
        role="region"
        aria-label="Agenda semanal de canchas"
        tabIndex={0}
      >
        <table className="schedule-table">
          <thead>
            <tr>
              <th className="day-column">Día</th>
              <th className="time-column">
                <div className="time-heading">
                  <span>Turno</span>
                  {canTogglePastDays && (
                    <button
                      type="button"
                      className="expand-week-button"
                      onClick={onToggleShowFullWeek}
                      aria-label={
                        showFullWeek
                          ? 'Ocultar días pasados'
                          : 'Ver semana completa'
                      }
                      title={
                        showFullWeek
                          ? 'Ocultar días pasados'
                          : 'Ver semana completa'
                      }
                    >
                      {showFullWeek ? (
                        <Minimize2 size={15} />
                      ) : (
                        <Expand size={15} />
                      )}
                      <span>
                        {showFullWeek ? 'Ocultar días' : 'Ver semana completa'}
                      </span>
                    </button>
                  )}
                </div>
              </th>
              {courts.map((court) => (
                <th
                  className={`court-heading court-heading-${court.id}`}
                  key={court.id}
                >
                  <span className="court-heading-name">{court.name}</span>
                </th>
              ))}
            </tr>
          </thead>
          <tbody>
            {groups.flatMap((group, groupIndex) =>
              group.rows.map((row, rowIndex) => {
                const isFirstDayRow = rowIndex === 0
                const rowKey = `${group.day.dateKey}-${row.placeholder ? 'placeholder' : row.time}-${rowIndex}`
                return (
                  <tr
                    key={rowKey}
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
                      {row.placeholder ? 'Turno especial' : row.time}
                    </th>
                    {courts.map((court) => {
                      const slot = createSlotDescriptor(group, row, court)
                      const booking = row.placeholder
                        ? undefined
                        : reservationsByKey.get(
                            slotBookingKey(
                              group.day.dateKey,
                              row.time,
                              court.id,
                            ),
                          )
                      const maintenance = maintenanceByCourt.get(court.id)
                      return (
                        <td key={court.id}>
                          <AgendaSlot
                            slot={slot}
                            booking={booking}
                            maintenance={maintenance}
                            copiedActive={copiedActive}
                            onClick={() => onSlotClick(slot)}
                          />
                        </td>
                      )
                    })}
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
