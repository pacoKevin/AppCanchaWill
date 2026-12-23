'use client'

import { useState } from 'react'
import { toggleMaintenanceAction } from '@/app/actions'
import { formatLongDate } from '@/domain/schedule'
import type { Court, Maintenance } from '@/domain/types'
import { ModalCloseButton, ModalShell } from './modal-shell'

interface MaintenanceModalProps {
  courts: Court[]
  maintenance: Maintenance[]
  onClose: () => void
  onToast: (message: string) => void
  onRefresh: () => void
}

export function MaintenanceModal({
  courts,
  maintenance,
  onClose,
  onToast,
  onRefresh,
}: MaintenanceModalProps) {
  const [pendingCourtId, setPendingCourtId] = useState<number | null>(null)
  const [error, setError] = useState('')

  async function handleToggle(court: Court) {
    if (pendingCourtId !== null) return
    setError('')
    setPendingCourtId(court.id)
    try {
      const result = await toggleMaintenanceAction(court.id)
      if (result.ok) {
        onToast(result.message)
        onRefresh()
      } else {
        setError(result.error)
      }
    } catch {
      setError('No se pudo actualizar el mantenimiento. Intentá de nuevo.')
    } finally {
      setPendingCourtId(null)
    }
  }

  return (
    <ModalShell
      titleId="maintenance-modal-title"
      onClose={onClose}
      className="maintenance-modal"
    >
      <div className="modal-header">
        <div>
          <p className="eyebrow">OPCIONES</p>
          <h2 id="maintenance-modal-title">Mantenimiento de canchas</h2>
          <p className="modal-court">
            Una cancha en mantenimiento no admite nuevas reservas.
          </p>
        </div>
        <ModalCloseButton onClose={onClose} />
      </div>

      <div className="maintenance-list">
        {courts.map((court) => {
          const active = maintenance.find((item) => item.courtId === court.id)
          return (
            <div className="maintenance-row" key={court.id}>
              <div>
                <strong>{court.name}</strong>
                <small>
                  {active
                    ? `En mantenimiento desde el ${formatLongDate(active.startedOn)}`
                    : 'Disponible para reservas'}
                </small>
              </div>
              <button
                className={`button ${active ? 'button-outline' : 'button-primary'}`}
                type="button"
                aria-pressed={Boolean(active)}
                onClick={() => handleToggle(court)}
                disabled={pendingCourtId !== null}
              >
                {pendingCourtId === court.id
                  ? 'Actualizando…'
                  : active
                    ? 'Finalizar mantenimiento'
                    : 'Poner en mantenimiento'}
              </button>
            </div>
          )
        })}
      </div>

      {error && (
        <p className="form-feedback" role="alert">
          {error}
        </p>
      )}
    </ModalShell>
  )
}
