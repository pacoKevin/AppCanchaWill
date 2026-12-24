'use client'

import { useState, type FormEvent } from 'react'
import { Check, Copy } from 'lucide-react'
import {
  cancelReservationAction,
  cancelSeriesAction,
  saveBookingAction,
  truncateSeriesAction,
} from '@/app/actions'
import { can } from '@/domain/permissions'
import {
  formatShortDate,
  getNextSpecialTime,
  getSpecialEndOptions,
  getSpecialStartOptions,
  isWeekendDateKey,
  type WeekDay,
} from '@/domain/schedule'
import type { Court, Reservation, User } from '@/domain/types'
import type { ActionResult, SaveBookingPayload } from '@/lib/action-types'
import {
  depositInputValue,
  type CopiedReservation,
  type SlotDescriptor,
} from './agenda-types'
import { ModalCloseButton, ModalShell } from './modal-shell'
import { SERIES_COLORS } from './series-colors'

export type ReservationModalInitial =
  | {
      mode: 'create'
      slot: SlotDescriptor
      prefill: CopiedReservation | null
    }
  | { mode: 'edit'; reservation: Reservation }

interface ReservationModalProps {
  user: User
  courts: Court[]
  weekDays: WeekDay[]
  initial: ReservationModalInitial
  onClose: () => void
  onSaved: (message: string) => void
  onCopied: (copied: CopiedReservation) => void
}

export function ReservationModal({
  user,
  courts,
  weekDays,
  initial,
  onClose,
  onSaved,
  onCopied,
}: ReservationModalProps) {
  const reservation = initial.mode === 'edit' ? initial.reservation : null
  const slot = initial.mode === 'create' ? initial.slot : null
  const prefill = initial.mode === 'create' ? initial.prefill : null
  const isEdit = reservation !== null
  const isSpecial = reservation
    ? reservation.special
    : Boolean(slot?.placeholder || slot?.specialOnly)

  const isAdmin = can(user.role, 'reservation:update_all')
  const fieldsLocked = isEdit && !isAdmin
  const canManageSeries =
    reservation !== null && isAdmin && reservation.seriesId !== null
  const canCopyReservation =
    reservation !== null && can(user.role, 'reservation:copy')
  const canRepeat =
    !isEdit && !isSpecial && can(user.role, 'series:manage')

  const baseDateKey = reservation?.dateKey ?? slot?.dateKey ?? ''
  const baseStartTime = reservation?.startTime ?? slot?.time ?? ''
  const baseCourtId = reservation?.courtId ?? slot?.courtId ?? courts[0]?.id ?? 0

  const initialSpecialStart = reservation?.special
    ? reservation.startTime
    : slot?.placeholder
      ? '12:00'
      : slot?.time || '12:00'

  const [client, setClient] = useState(
    reservation?.client ?? prefill?.client ?? '',
  )
  const [deposit, setDeposit] = useState(
    reservation
      ? depositInputValue(reservation.depositCents)
      : prefill?.deposit ?? '',
  )
  const [note, setNote] = useState(reservation?.note ?? prefill?.note ?? '')
  const [paid, setPaid] = useState(
    reservation?.paid ?? prefill?.paid ?? false,
  )
  const [repeatWeekly, setRepeatWeekly] = useState(false)
  const [seriesColor, setSeriesColor] = useState(0)
  const [specialDate, setSpecialDate] = useState(
    reservation?.dateKey ?? slot?.dateKey ?? weekDays[0]?.dateKey ?? '',
  )
  const [specialTime, setSpecialTime] = useState(initialSpecialStart)
  const [specialEndTime, setSpecialEndTime] = useState(
    reservation?.special && reservation.endTime > initialSpecialStart
      ? reservation.endTime
      : getNextSpecialTime(initialSpecialStart),
  )
  const [specialCourtId, setSpecialCourtId] = useState(
    reservation?.courtId ?? slot?.courtId ?? courts[0]?.id ?? 0,
  )
  const [error, setError] = useState('')
  const [isPending, setIsPending] = useState(false)

  const isWeekendSpecial = isSpecial && isWeekendDateKey(specialDate)
  const specialStartOptions = getSpecialStartOptions()
  const specialEndOptions = getSpecialEndOptions(specialTime)

  const selectedDay = weekDays.find((day) => day.dateKey === baseDateKey)
  const baseCourtName =
    courts.find((court) => court.id === baseCourtId)?.name ?? ''

  const modalEyebrow = isEdit
    ? 'EDITAR RESERVA'
    : isSpecial
      ? 'TURNO ESPECIAL'
      : 'NUEVA RESERVA'
  const modalTitle = reservation
    ? `${selectedDay?.name ?? ''} · ${
        reservation.special
          ? `${reservation.startTime}-${reservation.endTime}`
          : reservation.startTime
      }`
    : isSpecial
      ? slot?.placeholder
        ? `${slot.dayName} ${slot.dayLabel} · turno especial`
        : 'Agregar turno especial'
      : `${slot?.dayName ?? ''} · ${slot?.time ?? ''}`
  const modalSubtitle = reservation
    ? reservation.special
      ? `${baseCourtName} · turno especial`
      : baseCourtName
    : isSpecial
      ? 'Elegí fecha, horario y cancha'
      : slot?.courtName ?? ''

  async function runAction(action: () => Promise<ActionResult>) {
    if (isPending) return
    setError('')
    setIsPending(true)
    try {
      const result = await action()
      if (result.ok) {
        onSaved(result.message)
      } else {
        setError(result.error)
      }
    } catch {
      setError('No se pudo completar la acción. Intentá de nuevo.')
    } finally {
      setIsPending(false)
    }
  }

  function handleSpecialDateChange(value: string) {
    setSpecialDate(value)
    if (isWeekendDateKey(value) && specialEndTime <= specialTime) {
      setSpecialEndTime(getNextSpecialTime(specialTime))
    }
  }

  function handleSpecialStartChange(value: string) {
    setSpecialTime(value)
    if (specialEndTime <= value) {
      setSpecialEndTime(getNextSpecialTime(value))
    }
  }

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const payload: SaveBookingPayload = {
      ...(reservation ? { id: reservation.id } : {}),
      dateKey: isSpecial ? specialDate : baseDateKey,
      startTime: isSpecial ? specialTime : baseStartTime,
      endTime: isSpecial && isWeekendSpecial ? specialEndTime : undefined,
      courtId: isSpecial ? specialCourtId : baseCourtId,
      client,
      deposit,
      note,
      paid,
      special: isSpecial,
    }
    if (canRepeat && repeatWeekly) {
      payload.repeatWeekly = true
      payload.seriesColor = seriesColor
    }
    void runAction(() => saveBookingAction(payload))
  }

  function handleCancelReservation() {
    const current = reservation
    if (!current) return
    if (
      !window.confirm('¿Cancelar esta reserva? El horario quedará libre.')
    ) {
      return
    }
    void runAction(() => cancelReservationAction(current.id))
  }

  function handleTruncateSeries() {
    const current = reservation
    if (!current || current.seriesId === null) return
    if (
      !window.confirm(
        `¿Truncar la serie desde el ${formatShortDate(current.dateKey)}? Se cancelarán esta y las próximas ocurrencias.`,
      )
    ) {
      return
    }
    const seriesId = current.seriesId
    void runAction(() =>
      truncateSeriesAction(seriesId, current.dateKey),
    )
  }

  function handleCancelSeries() {
    const current = reservation
    if (!current || current.seriesId === null) return
    if (
      !window.confirm(
        '¿Cancelar toda la serie? Se cancelarán todas las ocurrencias activas.',
      )
    ) {
      return
    }
    const seriesId = current.seriesId
    void runAction(() => cancelSeriesAction(seriesId))
  }

  function handleCopy() {
    if (!reservation) return
    onCopied({ client, deposit, note, paid })
  }

  return (
    <ModalShell titleId="booking-modal-title" onClose={onClose}>
      <div className="modal-header">
        <div>
          <p className="eyebrow">{modalEyebrow}</p>
          <h2 id="booking-modal-title">{modalTitle}</h2>
          <p className="modal-court">{modalSubtitle}</p>
        </div>
        <ModalCloseButton onClose={onClose} />
      </div>

      <form onSubmit={handleSubmit}>
        {isSpecial && (
          <div className="special-fields">
            <label className="form-label" htmlFor="special-date">
              Fecha
            </label>
            <input
              id="special-date"
              type="date"
              value={specialDate}
              min={weekDays[0]?.dateKey}
              max={weekDays[6]?.dateKey}
              onChange={(event) => handleSpecialDateChange(event.target.value)}
              disabled={fieldsLocked}
              required
            />

            {isWeekendSpecial ? (
              <div className="special-time-range">
                <div className="special-time-field">
                  <label className="form-label" htmlFor="special-time">
                    Desde
                  </label>
                  <select
                    id="special-time"
                    value={specialTime}
                    onChange={(event) =>
                      handleSpecialStartChange(event.target.value)
                    }
                    disabled={fieldsLocked}
                    required
                  >
                    {specialStartOptions.map((time) => (
                      <option key={time} value={time}>
                        {time}
                      </option>
                    ))}
                  </select>
                </div>
                <div className="special-time-field">
                  <label className="form-label" htmlFor="special-end-time">
                    Hasta
                  </label>
                  <select
                    id="special-end-time"
                    value={specialEndTime}
                    onChange={(event) =>
                      setSpecialEndTime(event.target.value)
                    }
                    disabled={fieldsLocked}
                    required
                  >
                    {specialEndOptions.map((time) => (
                      <option key={time} value={time}>
                        {time}
                      </option>
                    ))}
                  </select>
                </div>
              </div>
            ) : (
              <>
                <label className="form-label" htmlFor="special-time">
                  Hora <span>De 8:00 a 17:30, cada 30 minutos</span>
                </label>
                <select
                  id="special-time"
                  value={specialTime}
                  onChange={(event) =>
                    handleSpecialStartChange(event.target.value)
                  }
                  disabled={fieldsLocked}
                  required
                >
                  {specialStartOptions.map((time) => (
                    <option key={time} value={time}>
                      {time}
                    </option>
                  ))}
                </select>
              </>
            )}

            <label className="form-label" htmlFor="special-court">
              Cancha
            </label>
            <select
              id="special-court"
              value={specialCourtId}
              onChange={(event) =>
                setSpecialCourtId(Number(event.target.value))
              }
              disabled={fieldsLocked}
            >
              {courts.map((court) => (
                <option key={court.id} value={court.id}>
                  {court.name}
                </option>
              ))}
            </select>
          </div>
        )}

        <label className="form-label" htmlFor="client-name">
          Nombre del cliente{' '}
          <span>{fieldsLocked ? 'Solo Admin' : 'Obligatorio'}</span>
        </label>
        <input
          id="client-name"
          autoFocus={!fieldsLocked}
          value={client}
          onChange={(event) => setClient(event.target.value)}
          placeholder="Ej.: Juan Pérez"
          required
          maxLength={80}
          disabled={fieldsLocked}
        />

        <label className="form-label" htmlFor="deposit">
          Seña <span>{fieldsLocked ? 'Solo Admin' : 'Opcional'}</span>
        </label>
        <div className="amount-input">
          <span>$</span>
          <input
            id="deposit"
            type="number"
            inputMode="decimal"
            min="0"
            step="0.01"
            value={deposit}
            onChange={(event) => setDeposit(event.target.value)}
            placeholder="0"
            disabled={fieldsLocked}
          />
        </div>

        <label className="form-label" htmlFor="booking-note">
          Nota <span>Opcional</span>
        </label>
        <textarea
          id="booking-note"
          className="booking-note-input"
          value={note}
          onChange={(event) => setNote(event.target.value)}
          placeholder="Agregá un detalle para esta reserva"
          maxLength={180}
          rows={2}
        />

        {canRepeat && (
          <div className="repeat-weekly-control">
            <label className="concurrent-toggle">
              <input
                type="checkbox"
                checked={repeatWeekly}
                onChange={(event) => setRepeatWeekly(event.target.checked)}
              />
              <span>
                <strong>Repetir semanalmente</strong>
              </span>
            </label>
            {repeatWeekly && (
              <fieldset className="concurrent-color-picker">
                <legend>Color para las reservas repetidas</legend>
                <div className="concurrent-color-options">
                  {SERIES_COLORS.map((color, index) => (
                    <button
                      key={color}
                      type="button"
                      className="concurrent-color-option"
                      role="radio"
                      aria-checked={seriesColor === index}
                      aria-label={`Color ${index + 1}`}
                      style={{ backgroundColor: color }}
                      onClick={() => setSeriesColor(index)}
                    />
                  ))}
                </div>
              </fieldset>
            )}
          </div>
        )}

        {canManageSeries && reservation && (
          <div className="series-panel">
            <p>Este turno forma parte de una serie semanal.</p>
            <div className="series-panel-actions">
              <button
                className="button button-outline"
                type="button"
                onClick={handleTruncateSeries}
                disabled={isPending}
              >
                Truncar desde esta fecha
              </button>
              <button
                className="button button-danger"
                type="button"
                onClick={handleCancelSeries}
                disabled={isPending}
              >
                Cancelar serie
              </button>
            </div>
          </div>
        )}

        {error && (
          <p className="form-feedback" role="alert">
            {error}
          </p>
        )}

        <div className="modal-actions reservation-actions">
          <div className="modal-secondary-actions">
            <button
              className={`paid-button ${paid ? 'paid-button-active' : ''}`}
              type="button"
              aria-pressed={paid}
              onClick={() => setPaid((value) => !value)}
              disabled={isPending}
            >
              <Check size={14} />
              {paid ? 'Pagado' : 'Marcar pagado'}
            </button>
            {canCopyReservation && (
              <button
                className="paid-button"
                type="button"
                onClick={handleCopy}
                disabled={isPending}
              >
                <Copy size={14} />
                Copiar reserva
              </button>
            )}
          </div>

          <div className="reservation-action-row">
            {isEdit && isAdmin && (
              <button
                className="button button-danger"
                type="button"
                onClick={handleCancelReservation}
                disabled={isPending}
              >
                Cancelar reserva
              </button>
            )}
            <button
              className="button button-primary"
              type="submit"
              disabled={isPending}
            >
              {isPending
                ? 'Procesando…'
                : repeatWeekly
                  ? 'Guardar y repetir'
                  : isEdit
                    ? 'Guardar cambios'
                    : 'Guardar reserva'}
            </button>
          </div>
        </div>
      </form>
    </ModalShell>
  )
}
