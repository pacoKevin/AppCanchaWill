'use client'

import { useEffect, useMemo, useRef, useState } from 'react'
import { useRouter } from 'next/navigation'
import type { AgendaView } from '@/application/use-cases/agenda'
import { can } from '@/domain/permissions'
import { formatLongDate } from '@/domain/schedule'
import type { Reservation, User } from '@/domain/types'
import { buildAgendaGroups } from './agenda-rows'
import { AgendaHeader } from './agenda-header'
import { AgendaSummary } from './agenda-summary'
import { AgendaTable } from './agenda-table'
import {
  slotBookingKey,
  type CopiedReservation,
  type SlotDescriptor,
} from './agenda-types'
import { CourtNamesModal } from './court-names-modal'
import { MaintenanceModal } from './maintenance-modal'
import { MobileAgenda } from './mobile-agenda'
import { ReservationModal } from './reservation-modal'
import { Toast } from './toast'
import { WeekNavigator } from './week-navigator'

type ModalState =
  | {
      kind: 'create'
      slot: SlotDescriptor
      prefill: CopiedReservation | null
    }
  | { kind: 'edit'; reservation: Reservation }

interface AgendaWorkspaceProps {
  user: User
  agenda: AgendaView
}

export function AgendaWorkspace({ user, agenda }: AgendaWorkspaceProps) {
  const router = useRouter()
  const [showFullWeek, setShowFullWeek] = useState(false)
  const [mobileCourtId, setMobileCourtId] = useState<number>(
    agenda.courts[0]?.id ?? 0,
  )
  const [modal, setModal] = useState<ModalState | null>(null)
  const [maintenanceOpen, setMaintenanceOpen] = useState(false)
  const [courtNamesOpen, setCourtNamesOpen] = useState(false)
  const [menuOpen, setMenuOpen] = useState(false)
  const [copied, setCopied] = useState<CopiedReservation | null>(null)
  const [toast, setToast] = useState('')
  const toastTimer = useRef<number | null>(null)

  useEffect(() => {
    setShowFullWeek(false)
    setMenuOpen(false)
  }, [agenda.weekStartKey])

  useEffect(() => {
    return () => {
      if (toastTimer.current !== null) {
        window.clearTimeout(toastTimer.current)
      }
    }
  }, [])

  const groups = useMemo(
    () =>
      buildAgendaGroups({
        weekDays: agenda.weekDays,
        reservations: agenda.reservations,
        isCurrentWeek: agenda.isCurrentWeek,
        showFullWeek,
      }),
    [
      agenda.weekDays,
      agenda.reservations,
      agenda.isCurrentWeek,
      showFullWeek,
    ],
  )

  const reservationsByKey = useMemo(() => {
    const map = new Map<string, Reservation>()
    for (const reservation of agenda.reservations) {
      map.set(
        slotBookingKey(
          reservation.dateKey,
          reservation.startTime,
          reservation.courtId,
        ),
        reservation,
      )
    }
    return map
  }, [agenda.reservations])

  const maintenanceByCourt = useMemo(
    () =>
      new Map(agenda.maintenance.map((item) => [item.courtId, item])),
    [agenda.maintenance],
  )

  const canTogglePastDays =
    agenda.isCurrentWeek && agenda.weekDays.some((day) => day.isPast)
  const canCopy = can(user.role, 'reservation:copy')
  const copiedActive = Boolean(copied) && canCopy

  function showToast(message: string) {
    setToast(message)
    if (toastTimer.current !== null) {
      window.clearTimeout(toastTimer.current)
    }
    toastTimer.current = window.setTimeout(() => setToast(''), 3200)
  }

  function refreshAgenda() {
    router.refresh()
  }

  function handleSaved(message: string) {
    setModal(null)
    setCopied(null)
    showToast(message)
    refreshAgenda()
  }

  function handleCopied(copiedReservation: CopiedReservation) {
    setCopied(copiedReservation)
    setModal(null)
    showToast(
      `Datos de ${copiedReservation.client} copiados. Elegí un turno libre para pegarlos.`,
    )
  }

  function openSpecialModal() {
    setMenuOpen(false)
    const day =
      agenda.weekDays.find((candidate) => !candidate.isPast) ??
      agenda.weekDays[0]
    const court = agenda.courts[0]
    if (!day || !court) return
    setModal({
      kind: 'create',
      slot: {
        dateKey: day.dateKey,
        dayIndex: agenda.weekDays.indexOf(day),
        dayName: day.name,
        dayLabel: day.label,
        time: '12:00',
        placeholder: false,
        specialOnly: true,
        courtId: court.id,
        courtName: court.name,
      },
      prefill: null,
    })
  }

  function handleSlotClick(slot: SlotDescriptor) {
    const booking = slot.placeholder
      ? undefined
      : reservationsByKey.get(
          slotBookingKey(slot.dateKey, slot.time, slot.courtId),
        )
    const maintenance = maintenanceByCourt.get(slot.courtId)

    if (!booking && maintenance) {
      showToast(
        `${slot.courtName} está en mantenimiento desde el ${formatLongDate(maintenance.startedOn)}`,
      )
      return
    }

    if (booking) {
      setModal({ kind: 'edit', reservation: booking })
      return
    }

    if (copiedActive && copied) {
      setModal({ kind: 'create', slot, prefill: copied })
      showToast('Revisá los datos y guardá la nueva reserva')
      return
    }

    setModal({ kind: 'create', slot, prefill: null })
  }

  function handleExport() {
    setMenuOpen(false)
    const link = document.createElement('a')
    link.href = '/api/export'
    link.rel = 'noopener'
    document.body.appendChild(link)
    link.click()
    link.remove()
  }

  return (
    <main className="app-shell">
      <AgendaHeader
        user={user}
        menuOpen={menuOpen}
        onToggleMenu={() => setMenuOpen((open) => !open)}
        onOpenSpecial={openSpecialModal}
        onOpenCourtNames={() => {
          setMenuOpen(false)
          setCourtNamesOpen(true)
        }}
        onOpenMaintenance={() => {
          setMenuOpen(false)
          setMaintenanceOpen(true)
        }}
        onExport={handleExport}
      />

      <section className="page-content" id="inicio">
        <AgendaSummary activeCount={agenda.reservations.length} />
        <WeekNavigator
          weekStartKey={agenda.weekStartKey}
          rangeLabel={agenda.rangeLabel}
          isCurrentWeek={agenda.isCurrentWeek}
        />

        <AgendaTable
          groups={groups}
          courts={agenda.courts}
          reservationsByKey={reservationsByKey}
          maintenanceByCourt={maintenanceByCourt}
          copiedActive={copiedActive}
          showFullWeek={showFullWeek}
          canTogglePastDays={canTogglePastDays}
          onToggleShowFullWeek={() => setShowFullWeek((show) => !show)}
          onSlotClick={handleSlotClick}
        />

        <MobileAgenda
          groups={groups}
          courts={agenda.courts}
          activeCourtId={mobileCourtId}
          onSelectCourt={setMobileCourtId}
          reservationsByKey={reservationsByKey}
          maintenanceByCourt={maintenanceByCourt}
          copiedActive={copiedActive}
          showFullWeek={showFullWeek}
          canTogglePastDays={canTogglePastDays}
          onToggleShowFullWeek={() => setShowFullWeek((show) => !show)}
          onSlotClick={handleSlotClick}
        />

        <p className="footnote">
          Los cambios se guardan en la base de datos del club y se mantienen al
          recargar la página.
        </p>
      </section>

      {modal && (
        <ReservationModal
          user={user}
          courts={agenda.courts}
          weekDays={agenda.weekDays}
          initial={
            modal.kind === 'edit'
              ? { mode: 'edit', reservation: modal.reservation }
              : {
                  mode: 'create',
                  slot: modal.slot,
                  prefill: modal.prefill,
                }
          }
          onClose={() => setModal(null)}
          onSaved={handleSaved}
          onCopied={handleCopied}
        />
      )}

      {maintenanceOpen && (
        <MaintenanceModal
          courts={agenda.courts}
          maintenance={agenda.maintenance}
          onClose={() => setMaintenanceOpen(false)}
          onToast={showToast}
          onRefresh={refreshAgenda}
        />
      )}

      {courtNamesOpen && (
        <CourtNamesModal
          courts={agenda.courts}
          onClose={() => setCourtNamesOpen(false)}
          onSaved={(message) => {
            setCourtNamesOpen(false)
            showToast(message)
            refreshAgenda()
          }}
        />
      )}

      <Toast message={toast} />

      <div className="mobile-bottom-note">
        <span className="summary-dot available-dot" /> Libre
        <span className="summary-dot booked-dot" /> Reservada
        <span className="summary-dot paid-dot" /> Pagada
      </div>
    </main>
  )
}
