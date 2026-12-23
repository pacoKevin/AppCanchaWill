'use client'

import type { CSSProperties } from 'react'
import { ClipboardPaste, Plus, Wrench } from 'lucide-react'
import { formatMoney } from '@/domain/reservation-rules'
import { formatLongDate, formatShortDate } from '@/domain/schedule'
import type { Maintenance, Reservation } from '@/domain/types'
import type { SlotDescriptor } from './agenda-types'

const SERIES_COLORS = [
  '#dcebe1',
  '#e8e1f3',
  '#f4e4d2',
  '#dce8f1',
  '#f3dfe3',
  '#eee9d6',
  '#d8eceb',
  '#e9e0d5',
  '#e1e7d7',
  '#f1e1d5',
]

function getSeriesColor(seriesId: number): string {
  return SERIES_COLORS[Math.abs(seriesId) % SERIES_COLORS.length]
}

interface AgendaSlotProps {
  slot: SlotDescriptor
  booking?: Reservation
  maintenance?: Maintenance
  copiedActive: boolean
  onClick: () => void
}

export function AgendaSlot({
  slot,
  booking,
  maintenance,
  copiedActive,
  onClick,
}: AgendaSlotProps) {
  const isMaintenanceBlock = Boolean(maintenance) && !booking
  const isPasteTarget = copiedActive && !booking && !maintenance
  const isSeries = booking?.seriesId !== null && booking?.seriesId !== undefined

  const classes = [
    'slot',
    isMaintenanceBlock
      ? 'slot-maintenance'
      : booking
        ? 'slot-booked'
        : 'slot-free',
    booking?.paid ? 'slot-paid' : '',
    isSeries ? 'slot-concurrent' : '',
    isPasteTarget ? 'slot-paste-target' : '',
  ]
    .filter(Boolean)
    .join(' ')

  const style = isSeries
    ? ({
        '--concurrent-color': getSeriesColor(booking.seriesId as number),
      } as CSSProperties)
    : undefined

  const statusLabel = booking
    ? isSeries
      ? 'Repetición semanal'
      : booking.special
        ? 'Turno especial'
        : 'Reservada'
    : ''

  const maintenanceLongDate = maintenance ? formatLongDate(maintenance.startedOn) : ''
  const maintenanceShortDate = maintenance ? formatShortDate(maintenance.startedOn) : ''

  const ariaLabel = isMaintenanceBlock
    ? `${slot.courtName} en mantenimiento desde ${maintenanceLongDate}`
    : booking
      ? `${slot.dayName} ${slot.dayLabel}, ${slot.time ? `${slot.time}, ` : ''}${slot.courtName}, ${statusLabel.toLowerCase()} para ${booking.client}${booking.paid ? ', pagada' : ''}`
      : `${slot.dayName} ${slot.dayLabel}, ${slot.placeholder ? 'turno especial' : slot.time}, ${slot.courtName}, ${
          isPasteTarget
            ? 'disponible, pegar reserva copiada'
            : slot.placeholder || slot.specialOnly
              ? 'agregar turno especial'
              : 'disponible'
        }`

  return (
    <button
      className={classes}
      style={style}
      type="button"
      onClick={onClick}
      aria-label={ariaLabel}
    >
      {isMaintenanceBlock ? (
        <>
          <Wrench size={16} />
          <strong>En mantenimiento</strong>
          <small>Desde {maintenanceShortDate}</small>
        </>
      ) : booking ? (
        <>
          {!booking.paid && <span className="slot-status">{statusLabel}</span>}
          <strong>{booking.client}</strong>
          {booking.paid ? (
            <small className="booking-deposit">Pagado</small>
          ) : booking.depositCents !== null ? (
            <small className="booking-deposit">
              Seña: {formatMoney(booking.depositCents)}
            </small>
          ) : null}
        </>
      ) : isPasteTarget ? (
        <>
          <ClipboardPaste size={16} />
          <span className="free-label">Pegar reserva</span>
        </>
      ) : slot.placeholder ? (
        <>
          <span className="free-plus">
            <Plus size={16} />
          </span>
          <span className="free-label">Agregar turno</span>
        </>
      ) : slot.specialOnly ? (
        <>
          <span className="free-plus">
            <Plus size={16} />
          </span>
          <span className="free-label">Agregar</span>
        </>
      ) : (
        <>
          <span className="free-plus">
            <Plus size={16} />
          </span>
          <span className="free-label">Libre</span>
        </>
      )}
    </button>
  )
}
