'use client'

import { useState, type FormEvent } from 'react'
import { renameCourtsAction } from '@/app/actions'
import type { Court } from '@/domain/types'
import { ModalCloseButton, ModalShell } from './modal-shell'

interface CourtNamesModalProps {
  courts: Court[]
  onClose: () => void
  onSaved: (message: string) => void
}

export function CourtNamesModal({
  courts,
  onClose,
  onSaved,
}: CourtNamesModalProps) {
  const [drafts, setDrafts] = useState<string[]>(() =>
    courts.map((court) => court.name),
  )
  const [error, setError] = useState('')
  const [isPending, setIsPending] = useState(false)

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (isPending) return
    setError('')
    setIsPending(true)
    try {
      const result = await renameCourtsAction(drafts)
      if (result.ok) {
        onSaved(result.message)
      } else {
        setError(result.error)
      }
    } catch {
      setError('No se pudieron guardar los nombres. Intentá de nuevo.')
    } finally {
      setIsPending(false)
    }
  }

  return (
    <ModalShell
      titleId="court-names-title"
      onClose={onClose}
      className="court-names-modal"
    >
      <div className="modal-header">
        <div>
          <p className="eyebrow">OPCIONES</p>
          <h2 id="court-names-title">Nombre de canchas</h2>
        </div>
        <ModalCloseButton onClose={onClose} />
      </div>

      <form onSubmit={handleSubmit}>
        {courts.map((court, index) => (
          <div key={court.id}>
            <label className="form-label" htmlFor={`court-name-${court.id}`}>
              Cancha {index + 1}
            </label>
            <input
              id={`court-name-${court.id}`}
              value={drafts[index] ?? ''}
              onChange={(event) => {
                const value = event.target.value
                setDrafts((current) =>
                  current.map((item, itemIndex) =>
                    itemIndex === index ? value : item,
                  ),
                )
              }}
              maxLength={60}
              required
              disabled={isPending}
            />
          </div>
        ))}

        {error && (
          <p className="form-feedback" role="alert">
            {error}
          </p>
        )}

        <div className="modal-actions">
          <button
            className="button button-primary"
            type="submit"
            disabled={isPending}
          >
            {isPending ? 'Guardando…' : 'Guardar nombres'}
          </button>
        </div>
      </form>
    </ModalShell>
  )
}
