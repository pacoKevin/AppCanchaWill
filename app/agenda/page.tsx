'use client'

import { useMemo, useState } from 'react'
import { CalendarDays, Check, ChevronDown, ChevronLeft, ChevronRight, ClipboardPaste, Copy, Download, Expand, Minimize2, Plus, Settings2, Wrench, X } from 'lucide-react'

type Reservation = {
  client: string
  deposit: string
  note: string
  paid: boolean
  concurrent: boolean
  concurrentColor?: number
  special: boolean
  endTime?: string
}
type Slot = { dateKey: string; hour: string; court: number; day: number; placeholder?: boolean }
type WeekDay = { name: string; label: string; dateKey: string; isPast: boolean }
type DisplayRow = { dayIndex: number; hour: string; placeholder?: boolean }

const days = ['Lunes', 'Martes', 'Miércoles', 'Jueves', 'Viernes', 'Sábado', 'Domingo']
const hours = [18, 19, 20, 21, 22, 23]
const initialCourts = ['Cancha 1', 'Cancha 2', 'Cancha 3']
const concurrentColors = ['#dcebe1', '#e8e1f3', '#f4e4d2', '#dce8f1', '#f3dfe3', '#eee9d6', '#d8eceb', '#e9e0d5', '#e1e7d7', '#f1e1d5']
const keyOf = ({ dateKey, hour, court }: Slot) => `${dateKey}|${hour}|${court}`

function getDateKey(date: Date) {
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`
}

function parseDateKey(key: string) {
  const [year, month, day] = key.split('-').map(Number)
  return new Date(year, month - 1, day)
}

function getWeekDays(weekOffset: number): WeekDay[] {
  const now = new Date()
  const today = new Date(now.getFullYear(), now.getMonth(), now.getDate())
  const monday = new Date(today)
  monday.setDate(today.getDate() - ((today.getDay() + 6) % 7) + weekOffset * 7)
  return days.map((name, index) => {
    const date = new Date(monday)
    date.setDate(monday.getDate() + index)
    return { name, label: `${date.getDate()}/${date.getMonth() + 1}`, dateKey: getDateKey(date), isPast: date < today }
  })
}

function getWeekRangeLabel(weekDays: WeekDay[]) {
  const start = parseDateKey(weekDays[0].dateKey)
  const end = parseDateKey(weekDays[6].dateKey)
  const formatter = new Intl.DateTimeFormat('es-AR', { month: 'long' })
  const capitalize = (value: string) => value.replace(/^./, (character) => character.toLocaleUpperCase('es-AR'))
  const startMonth = capitalize(formatter.format(start))
  const endMonth = capitalize(formatter.format(end))
  const startLabel = startMonth === endMonth ? `${start.getDate()}` : `${start.getDate()} de ${startMonth}`
  const yearLabel = start.getFullYear() === end.getFullYear() ? '' : ` de ${start.getFullYear()}`
  return `${startLabel} al ${end.getDate()} de ${endMonth}${yearLabel}`
}

function getConcurrentColor(name: string) {
  return name.trim().toLocaleLowerCase().split('').reduce((sum, character) => sum + character.charCodeAt(0), 0) % concurrentColors.length
}

function getSpecialTimes() {
  return Array.from({ length: 21 }, (_, index) => {
    const minutes = 8 * 60 + index * 30
    return `${String(Math.floor(minutes / 60)).padStart(2, '0')}:${String(minutes % 60).padStart(2, '0')}`
  })
}

function getNextSpecialTime(time: string) {
  return getSpecialTimes().find((candidate) => candidate > time) ?? ''
}

export default function Home() {
  const [courts, setCourts] = useState(initialCourts)
  const [reservations, setReservations] = useState<Record<string, Reservation>>({})
  const [selected, setSelected] = useState<Slot | null>(null)
  const [client, setClient] = useState('')
  const [deposit, setDeposit] = useState('')
  const [note, setNote] = useState('')
  const [paid, setPaid] = useState(false)
  const [concurrent, setConcurrent] = useState(false)
  const [concurrentColor, setConcurrentColor] = useState(0)
  const [maintenance, setMaintenance] = useState<Record<number, string>>({})
  const [maintenanceOpen, setMaintenanceOpen] = useState(false)
  const [copiedReservation, setCopiedReservation] = useState<Reservation | null>(null)
  const [isSpecial, setIsSpecial] = useState(false)
  const [specialDate, setSpecialDate] = useState('')
  const [specialTime, setSpecialTime] = useState('12:00')
  const [specialEndTime, setSpecialEndTime] = useState('12:30')
  const [specialCourt, setSpecialCourt] = useState(0)
  const [isHeaderMenuOpen, setIsHeaderMenuOpen] = useState(false)
  const [courtNamesOpen, setCourtNamesOpen] = useState(false)
  const [courtDrafts, setCourtDrafts] = useState(initialCourts)
  const [notice, setNotice] = useState('')
  const [weekOffset, setWeekOffset] = useState(0)
  const [showFullWeek, setShowFullWeek] = useState(false)
  const [mobileCourt, setMobileCourt] = useState(0)

  const weekDays = useMemo(() => getWeekDays(weekOffset), [weekOffset])
  const weekRangeLabel = useMemo(() => getWeekRangeLabel(weekDays), [weekDays])
  const weekDateKeys = useMemo(() => new Set(weekDays.map(({ dateKey }) => dateKey)), [weekDays])
  const occupied = Object.keys(reservations).filter((key) => weekDateKeys.has(key.split('|')[0])).length
  const canGoBack = weekOffset > -4
  const canGoForward = weekOffset < 6
  const isWeekendSpecial = isSpecial && Boolean(specialDate) && [0, 6].includes(parseDateKey(specialDate).getDay())

  const displayRows = useMemo<DisplayRow[]>(() => weekDays.flatMap((day, dayIndex) => {
    if (day.isPast && weekOffset === 0 && !showFullWeek) return []
    if (dayIndex < 5) {
      const specialRows = [...new Set(Object.entries(reservations)
        .filter(([key, booking]) => key.startsWith(`${day.dateKey}|`) && booking.special)
        .map(([key]) => key.split('|')[1]))].map((hour) => ({ dayIndex, hour }))
      return [...hours.map((hour) => ({ dayIndex, hour: `${hour}:00` })), ...specialRows]
        .sort((a, b) => a.hour.localeCompare(b.hour))
    }
    const specialRows = [...new Set(Object.entries(reservations)
      .filter(([key, booking]) => key.startsWith(`${day.dateKey}|`) && booking.special)
      .map(([key]) => key.split('|')[1]))].map((hour) => ({ dayIndex, hour }))
    return [...specialRows, { dayIndex, hour: 'special-new', placeholder: true }]
  }), [weekDays, weekOffset, showFullWeek, reservations])

  function showNotice(message: string) {
    setNotice(message)
    window.setTimeout(() => setNotice(''), 2600)
  }

  function openSlot(slot: Slot) {
    const booking = slot.placeholder ? undefined : reservations[keyOf(slot)]
    setSelected(slot)
    setClient(booking?.client ?? '')
    setDeposit(booking?.deposit ?? '')
    setNote(booking?.note ?? '')
    setPaid(booking?.paid ?? false)
    setConcurrent(booking?.concurrent ?? false)
    setConcurrentColor(booking?.concurrentColor ?? getConcurrentColor(booking?.client ?? ''))
    setIsSpecial(slot.placeholder || booking?.special || false)
    setSpecialDate(slot.dateKey)
    const startTime = slot.placeholder ? '12:00' : slot.hour
    setSpecialTime(startTime)
    setSpecialEndTime(booking?.endTime ?? getNextSpecialTime(startTime))
    setSpecialCourt(slot.court)
  }

  function openSpecialOption() {
    const dateKey = (weekDays.find((day) => !day.isPast) ?? weekDays[0]).dateKey
    const weekIndex = weekDays.findIndex((day) => day.dateKey === dateKey)
    setSelected({ dateKey, hour: '12:00', court: 0, day: weekIndex })
    setClient('')
    setDeposit('')
    setNote('')
    setPaid(false)
    setConcurrent(false)
    setConcurrentColor(0)
    setIsSpecial(true)
    setSpecialDate(dateKey)
    setSpecialTime('12:00')
    setSpecialEndTime('12:30')
    setSpecialCourt(0)
    setIsHeaderMenuOpen(false)
  }

  function updateSpecialStartTime(time: string) {
    setSpecialTime(time)
    setSpecialEndTime((current) => current > time ? current : getNextSpecialTime(time))
  }

  function saveReservation(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    if (!selected || !client.trim()) return
    const targetCourt = isSpecial ? specialCourt : selected.court
    const editingExistingReservation = !selected.placeholder && Boolean(reservations[keyOf(selected)])
    if (maintenance[targetCourt] !== undefined && !editingExistingReservation) {
      showNotice(`${courts[targetCourt]} está en mantenimiento`)
      return
    }
    if (isWeekendSpecial && (!specialEndTime || specialEndTime <= specialTime)) {
      showNotice('La hora hasta debe ser posterior a la hora desde')
      return
    }
    const slot = isSpecial
      ? { ...selected, dateKey: specialDate, hour: specialTime, court: specialCourt, placeholder: false }
      : selected
    const reservationKey = keyOf(slot)
    const existing = reservations[reservationKey]
    if (existing && reservationKey !== keyOf(selected) && !selected.placeholder) {
      showNotice('Ese horario ya tiene una reserva')
      return
    }
    const reservation: Reservation = {
      client: client.trim(), deposit: deposit.trim(), note: note.trim(), paid, concurrent,
      concurrentColor: concurrent ? concurrentColor : undefined,
      special: isSpecial,
      endTime: isWeekendSpecial ? specialEndTime : undefined,
    }
    setReservations((current) => {
      const next = { ...current }
      if (selected.placeholder) {
        next[reservationKey] = reservation
      } else {
        const originalKey = keyOf(selected)
        if (originalKey !== reservationKey) delete next[originalKey]
        next[reservationKey] = reservation
      }
      if (concurrent && !isSpecial) {
        const startDate = parseDateKey(slot.dateKey)
        for (let week = 1; week <= 6; week += 1) {
          const future = new Date(startDate)
          future.setDate(startDate.getDate() + week * 7)
          const futureKey = keyOf({ ...slot, dateKey: getDateKey(future) })
          if (!next[futureKey]) next[futureKey] = { ...reservation, deposit: '', note: '', paid: false, concurrent: true }
        }
      }
      return next
    })
    setSelected(null)
    setCopiedReservation(null)
    showNotice(concurrent && !isSpecial ? 'Reserva guardada y repetida por 6 semanas' : 'Reserva guardada en esta sesión')
  }

  function removeReservation() {
    if (!selected) return
    const slot = selected.placeholder ? { ...selected, dateKey: specialDate, hour: specialTime, court: specialCourt } : selected
    setReservations((current) => {
      const next = { ...current }
      const booking = next[keyOf(slot)]
      delete next[keyOf(slot)]
      if (booking?.concurrent) {
        const startDate = parseDateKey(slot.dateKey)
        for (let week = 1; week <= 6; week += 1) {
          const future = new Date(startDate)
          future.setDate(startDate.getDate() + week * 7)
          const futureKey = keyOf({ ...slot, dateKey: getDateKey(future) })
          if (next[futureKey]?.concurrent && next[futureKey].client === booking.client) delete next[futureKey]
        }
      }
      return next
    })
    setSelected(null)
  }

  function exportRecords() {
    const rows: string[][] = [['Día', 'Horario', 'Cancha', 'Cliente', 'Seña', 'Pagado', 'Nota']]
    Object.entries(reservations).forEach(([key, reservation]) => {
      const [dateKey, time] = key.split('|')
      const date = parseDateKey(dateKey)
      const dayName = days[(date.getDay() + 6) % 7]
      const court = Number(key.split('|')[2])
      rows.push([`${dayName} ${date.getDate()}/${date.getMonth() + 1}/${date.getFullYear()}`, time, courts[court], reservation.client, reservation.deposit || 'Sin seña', reservation.paid ? 'Sí' : 'No', reservation.note])
    })
    const csv = rows.map((row) => row.map((cell) => `"${cell.replaceAll('"', '""')}"`).join(';')).join('\n')
    const blob = new Blob(['\uFEFF' + csv], { type: 'text/csv;charset=utf-8' })
    const link = document.createElement('a')
    link.href = URL.createObjectURL(blob)
    link.download = `reservas-${new Date().toISOString().slice(0, 10)}.csv`
    link.click()
    URL.revokeObjectURL(link.href)
  }

  function saveCourtNames(event: React.FormEvent<HTMLFormElement>) {
    event.preventDefault()
    const nextNames = courtDrafts.map((name, index) => name.trim() || `Cancha ${index + 1}`)
    setCourts(nextNames)
    setCourtNamesOpen(false)
    showNotice('Nombres de canchas actualizados')
  }

  function openMaintenanceOptions() {
    setMaintenanceOpen(true)
    setIsHeaderMenuOpen(false)
  }

  function toggleMaintenance(courtIndex: number) {
    setMaintenance((current) => {
      const next = { ...current }
      if (next[courtIndex] !== undefined) delete next[courtIndex]
      else next[courtIndex] = getDateKey(new Date())
      return next
    })
  }

  function copyReservation(booking: Reservation) {
    setCopiedReservation({ ...booking })
    setSelected(null)
    showNotice(`Datos de ${booking.client} copiados. Elegí un turno libre para pegarlos.`)
  }

  function handleSlotClick(slot: Slot, booking?: Reservation) {
    if (maintenance[slot.court] !== undefined && !booking) {
      const date = new Intl.DateTimeFormat('es-AR', { dateStyle: 'long' }).format(parseDateKey(maintenance[slot.court]))
      showNotice(`${courts[slot.court]} está en mantenimiento desde el ${date}`)
      return
    }
    if (!booking && copiedReservation && !slot.placeholder) {
      openSlot(slot)
      setClient(copiedReservation.client)
      setDeposit(copiedReservation.deposit)
      setNote(copiedReservation.note)
      setPaid(copiedReservation.paid)
      setConcurrent(false)
      setConcurrentColor(copiedReservation.concurrentColor ?? 0)
      showNotice('Revisá los datos y guardá la nueva reserva')
      return
    }
    openSlot(slot)
  }

  function renderSlot(slot: Slot, booking?: Reservation) {
    const maintenanceStart = maintenance[slot.court]
    const maintenanceDate = maintenanceStart ? new Intl.DateTimeFormat('es-AR', { dateStyle: 'long' }).format(parseDateKey(maintenanceStart)) : ''
    const isMaintenanceBlock = maintenanceStart !== undefined && !booking
    return <button
      className={`slot ${isMaintenanceBlock ? 'slot-maintenance' : booking ? 'slot-booked' : 'slot-free'} ${booking?.paid ? 'slot-paid' : ''} ${booking?.concurrent ? 'slot-concurrent' : ''} ${copiedReservation && !booking && !maintenanceStart ? 'slot-paste-target' : ''}`}
      style={booking?.concurrent && booking.concurrentColor !== undefined ? { '--concurrent-color': concurrentColors[booking.concurrentColor] } as React.CSSProperties : undefined}
      onClick={() => handleSlotClick(slot, booking)}
      aria-label={isMaintenanceBlock ? `${courts[slot.court]} en mantenimiento desde ${maintenanceDate}` : booking ? `${days[slot.day]} ${slot.hour}, ${courts[slot.court]}, reservada para ${booking.client}${booking.paid ? ', pagada' : ''}` : `${days[slot.day]} ${slot.hour}, ${courts[slot.court]}, ${copiedReservation ? 'disponible, pegar reserva copiada' : 'disponible'}`}
    >
      {isMaintenanceBlock ? <><Wrench size={16} /><strong>En mantenimiento</strong><small>Desde {maintenanceDate}</small></> : booking ? <>{!booking.paid && <span className="slot-status">{booking.concurrent ? 'Repetición semanal' : 'Reservada'}</span>}<strong>{booking.client}</strong>{booking.paid ? <small className="booking-deposit">Pagado</small> : booking.deposit && <small className="booking-deposit">Seña: ${booking.deposit}</small>}</> : slot.placeholder && slot.court === 0 ? <><span className="free-plus"><Plus size={16} /></span><span className="free-label">Agregar turno</span></> : copiedReservation ? <><ClipboardPaste size={16} /><span className="free-label">Pegar reserva</span></> : <><span className="free-plus"><Plus size={16} /></span><span className="free-label">Libre</span></>}
    </button>
  }

  return (
    <main className="app-shell">
      <header className="topbar">
        <a className="brand" href="#inicio" aria-label="Cancha Clara, inicio">
          <span className="brand-mark"><CalendarDays size={21} strokeWidth={2.2} /></span>
          <span><strong>Cancha Clara</strong><small>Gestión de turnos</small></span>
        </a>
        <div className="header-actions">
          <div className="user-chip"><span className="avatar">A</span><span>Administrador</span></div>
          <div className="options-menu-wrap">
            <button className="button button-outline options-button" type="button" aria-haspopup="menu" aria-expanded={isHeaderMenuOpen} onClick={() => setIsHeaderMenuOpen((open) => !open)}><Settings2 size={16} /> Opciones <ChevronDown size={16} /></button>
            {isHeaderMenuOpen && <div className="header-dropdown" role="menu">
              <button type="button" role="menuitem" onClick={() => { setCourtDrafts([...courts]); setCourtNamesOpen(true); setIsHeaderMenuOpen(false) }}><span>Nombre de canchas</span></button>
              <button type="button" role="menuitem" onClick={openMaintenanceOptions}><Wrench size={16} /> Mantenimiento de canchas</button>
              <button type="button" role="menuitem" onClick={openSpecialOption}><Plus size={16} /> Turnos especiales</button>
              <button type="button" role="menuitem" onClick={() => { exportRecords(); setIsHeaderMenuOpen(false) }}><Download size={16} /> Exportar registros</button>
              <button type="button" role="menuitem" disabled title="Disponible al configurar inicio de sesión seguro">Salir</button>
            </div>}
          </div>
        </div>
      </header>

      <section className="page-content" id="inicio">
        <div className="summary-strip">
          <div className="summary-item"><span className="summary-dot available-dot" /><span><strong>Disponible</strong><small>Horario libre</small></span></div>
          <div className="summary-item"><span className="summary-dot booked-dot" /><span><strong>Reservada</strong><small>Con cliente</small></span></div>
          <div className="summary-count"><strong>{occupied}</strong><span>reservas esta semana</span></div>
        </div>

        <div className={`week-picker ${weekOffset === 0 ? 'week-picker-current' : ''}`} role="group" aria-label="Navegar semanas">
          <button type="button" aria-label="Semana anterior" disabled={!canGoBack} onClick={() => { setWeekOffset((offset) => offset - 1); setShowFullWeek(false) }}><ChevronLeft size={17} /></button>
          <span aria-live="polite">{weekRangeLabel}{weekOffset === 0 && <small>Semana actual</small>}</span>
          <button type="button" aria-label="Semana siguiente" disabled={!canGoForward} onClick={() => { setWeekOffset((offset) => offset + 1); setShowFullWeek(false) }}><ChevronRight size={17} /></button>
        </div>

        <div className="schedule-frame">
          <div className="schedule-scroll" role="region" aria-label="Agenda semanal de canchas" tabIndex={0}>
            <table className="schedule-table">
              <thead><tr>
                <th className="day-column">Día</th>
                <th className="time-column"><div className="time-heading"><span>Turno</span><button type="button" className="expand-week-button" onClick={() => setShowFullWeek((show) => !show)} aria-label={showFullWeek ? 'Ocultar días pasados' : 'Ver semana completa'} title={showFullWeek ? 'Ocultar días pasados' : 'Ver semana completa'}>{showFullWeek ? <Minimize2 size={15} /> : <Expand size={15} />}<span>{showFullWeek ? 'Ocultar días' : 'Ver semana completa'}</span></button></div></th>
                {courts.map((court, index) => <th className={`court-heading court-heading-${index}`} key={index}><span className="court-heading-name">{court}</span></th>)}
              </tr></thead>
              <tbody>{displayRows.map((row, rowIndex) => {
                const day = weekDays[row.dayIndex]
                const isFirstDayRow = rowIndex === 0 || displayRows[rowIndex - 1].dayIndex !== row.dayIndex
                const dayRows = displayRows.filter((item) => item.dayIndex === row.dayIndex).length
                return <tr key={`${day.dateKey}-${row.hour}-${rowIndex}`} className={isFirstDayRow && rowIndex > 0 ? 'day-start' : ''}>
                  {isFirstDayRow && <th className="day-cell" scope="rowgroup" rowSpan={dayRows}><span className="day-name">{day.name}</span><small className="day-date">{day.label}</small></th>}
                  <th className="time-cell" scope="row">{row.placeholder ? 'Turno especial' : row.hour}</th>
                  {courts.map((_, courtIndex) => {
                    const slot: Slot = { dateKey: day.dateKey, day: row.dayIndex, hour: row.placeholder ? 'special-new' : row.hour, court: courtIndex, placeholder: row.placeholder }
                    const booking = row.placeholder ? undefined : reservations[keyOf(slot)]
                    return <td key={courtIndex}>{renderSlot(slot, booking)}</td>
                  })}
                </tr>
              })}</tbody>
            </table>
          </div>
        </div>

        <div className="mobile-courts">
          <div className="mobile-court-chips" role="group" aria-label="Seleccionar cancha">
            {courts.map((court, courtIndex) => <button className={`mobile-court-chip mobile-court-chip-${courtIndex}`} type="button" key={`${court}-${courtIndex}`} aria-pressed={mobileCourt === courtIndex} onClick={() => setMobileCourt(courtIndex)}>{court}</button>)}
          </div>
          <div className="mobile-court-table-frame">
            <table className={`mobile-court-table mobile-court-table-${mobileCourt}`} aria-label={`Agenda de ${courts[mobileCourt]}`}>
              <colgroup><col className="mobile-day-col" /><col className="mobile-hour-col" /><col className="mobile-booking-col" /></colgroup>
              <thead><tr><th scope="col">Día</th><th scope="colgroup" colSpan={2} className="mobile-turn-heading"><div className="mobile-turn-heading-inner"><span>Turno</span><button type="button" onClick={() => setShowFullWeek((show) => !show)} aria-label={showFullWeek ? 'Ocultar días pasados' : 'Ver semana completa'}>{showFullWeek ? <Minimize2 size={14} /> : <Expand size={14} />}<span>{showFullWeek ? 'Ocultar' : 'Semana completa'}</span></button></div></th></tr></thead>
              <tbody>{displayRows.map((row, rowIndex) => {
                const day = weekDays[row.dayIndex]
                const isFirstDayRow = rowIndex === 0 || displayRows[rowIndex - 1].dayIndex !== row.dayIndex
                const dayRows = displayRows.filter((item) => item.dayIndex === row.dayIndex).length
                const slot: Slot = { dateKey: day.dateKey, day: row.dayIndex, hour: row.placeholder ? 'special-new' : row.hour, court: mobileCourt, placeholder: row.placeholder }
                const booking = row.placeholder ? undefined : reservations[keyOf(slot)]
                return <tr key={`${day.dateKey}-${row.hour}-${rowIndex}`} className={isFirstDayRow && rowIndex > 0 ? 'day-start' : ''}>
                  {isFirstDayRow && <th className="day-cell" scope="rowgroup" rowSpan={dayRows}><span className="day-name">{day.name}</span><small className="day-date">{day.label}</small></th>}
                  <th className="time-cell" scope="row">{row.placeholder ? 'Especial' : row.hour}</th>
                  <td>{renderSlot(slot, booking)}</td>
                </tr>
              })}</tbody>
            </table>
          </div>
        </div>
        <p className="footnote">Los cambios de esta vista previa se mantienen solo mientras la página esté abierta.</p>
      </section>

      {selected && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setSelected(null) }}>
        <section className="booking-modal" role="dialog" aria-modal="true" aria-labelledby="modal-title">
          <div className="modal-header"><div><p className="eyebrow">{isSpecial ? 'TURNO ESPECIAL' : reservations[keyOf(selected)] ? 'EDITAR RESERVA' : 'NUEVA RESERVA'}</p><h2 id="modal-title">{isSpecial ? selected.placeholder ? `${days[selected.day]} ${weekDays[selected.day].label} · turno especial` : 'Agregar turno especial' : `${days[selected.day]} · ${selected.hour}`}</h2><p className="modal-court">{isSpecial ? 'Elegí fecha, horario y cancha' : courts[selected.court]}</p></div><button className="close-button" type="button" onClick={() => setSelected(null)} aria-label="Cerrar"><X size={20} /></button></div>
          <form onSubmit={saveReservation}>
            {isSpecial && <div className="special-fields">{!selected.placeholder && <><label className="form-label" htmlFor="special-date">Fecha</label><input id="special-date" type="date" value={specialDate} min={weekDays[0].dateKey} max={weekDays[6].dateKey} onChange={(event) => setSpecialDate(event.target.value)} required /></>}{isWeekendSpecial ? <div className="special-time-range"><div className="special-time-field"><label className="form-label" htmlFor="special-time">Desde</label><select id="special-time" value={specialTime} onChange={(event) => updateSpecialStartTime(event.target.value)} required>{getSpecialTimes().slice(0, -1).map((time) => <option key={time} value={time}>{time}</option>)}</select></div><div className="special-time-field"><label className="form-label" htmlFor="special-end-time">Hasta</label><select id="special-end-time" value={specialEndTime} onChange={(event) => setSpecialEndTime(event.target.value)} required>{getSpecialTimes().filter((time) => time > specialTime).map((time) => <option key={time} value={time}>{time}</option>)}</select></div></div> : <><label className="form-label" htmlFor="special-time">Hora <span>Entre 8:00 y 18:00</span></label><select id="special-time" value={specialTime} onChange={(event) => updateSpecialStartTime(event.target.value)} required>{getSpecialTimes().slice(0, -1).map((time) => <option key={time} value={time}>{time}</option>)}</select></>}<label className="form-label" htmlFor="special-court">Cancha</label><select id="special-court" value={specialCourt} onChange={(event) => setSpecialCourt(Number(event.target.value))}>{courts.map((court, index) => <option key={court} value={index}>{court}</option>)}</select></div>}
            <label className="form-label" htmlFor="client-name">Nombre del cliente <span>Obligatorio</span></label>
            <input id="client-name" autoFocus value={client} onChange={(event) => setClient(event.target.value)} placeholder="Ej.: Juan Pérez" required maxLength={80} />
            <label className="form-label" htmlFor="deposit">Seña <span>Opcional</span></label>
            <div className="amount-input"><span>$</span><input id="deposit" type="number" inputMode="decimal" min="0" step="0.01" value={deposit} onChange={(event) => setDeposit(event.target.value)} placeholder="0" /></div>
            <label className="form-label" htmlFor="booking-note">Nota <span>Opcional</span></label>
            <textarea id="booking-note" className="booking-note-input" value={note} onChange={(event) => setNote(event.target.value)} placeholder="Agregá un detalle para esta reserva" maxLength={180} rows={2} />
            {!isSpecial && <div className="repeat-weekly-control"><label className="concurrent-toggle"><input type="checkbox" checked={concurrent} onChange={(event) => setConcurrent(event.target.checked)} /><span><strong>Repetir semanalmente</strong></span></label>{concurrent && <fieldset className="concurrent-color-picker"><legend>Color para las reservas repetidas</legend><div className="concurrent-color-options">{concurrentColors.map((color, index) => <button key={color} className="concurrent-color-option" type="button" role="radio" aria-checked={concurrentColor === index} aria-label={`Color ${index + 1}`} title={`Color ${index + 1}`} style={{ backgroundColor: color }} onClick={() => setConcurrentColor(index)} />)}</div></fieldset>}</div>}
            <div className="modal-actions reservation-actions"><div className="modal-secondary-actions"><button className={`paid-button ${paid ? 'paid-button-active' : ''}`} type="button" aria-pressed={paid} onClick={() => setPaid((value) => !value)}><Check size={14} />{paid ? 'Pagado' : 'Marcar pagado'}</button>{reservations[keyOf(selected)] && <button className="paid-button" type="button" onClick={() => copyReservation(reservations[keyOf(selected)])}><Copy size={14} />Copiar reserva</button>}</div><div className="reservation-action-row">{reservations[keyOf(selected)] && <button className="button button-danger" type="button" onClick={removeReservation}>Eliminar</button>}<button className="button button-primary" type="submit">Guardar reserva</button></div></div>
          </form>
        </section>
      </div>}

      {maintenanceOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setMaintenanceOpen(false) }}>
        <section className="booking-modal maintenance-modal" role="dialog" aria-modal="true" aria-labelledby="maintenance-title">
          <div className="modal-header"><div><p className="eyebrow">OPCIONES</p><h2 id="maintenance-title">Mantenimiento de canchas</h2><p className="modal-court">Una cancha en mantenimiento no admite nuevas reservas.</p></div><button className="close-button" type="button" onClick={() => setMaintenanceOpen(false)} aria-label="Cerrar"><X size={20} /></button></div>
          <div className="maintenance-list">{courts.map((court, index) => {
            const start = maintenance[index]
            const startLabel = start ? new Intl.DateTimeFormat('es-AR', { dateStyle: 'long' }).format(parseDateKey(start)) : ''
            return <div className="maintenance-row" key={`${court}-${index}`}><div><strong>{court}</strong><small>{start ? `En mantenimiento desde el ${startLabel}` : 'Disponible para reservas'}</small></div><button className={`button ${start ? 'button-outline' : 'button-primary'}`} type="button" aria-pressed={Boolean(start)} onClick={() => toggleMaintenance(index)}>{start ? 'Finalizar mantenimiento' : 'Poner en mantenimiento'}</button></div>
          })}</div>
        </section>
      </div>}

      {courtNamesOpen && <div className="modal-backdrop" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setCourtNamesOpen(false) }}>
        <section className="booking-modal court-names-modal" role="dialog" aria-modal="true" aria-labelledby="court-names-title">
          <div className="modal-header"><div><p className="eyebrow">OPCIONES</p><h2 id="court-names-title">Nombre de canchas</h2></div><button className="close-button" type="button" onClick={() => setCourtNamesOpen(false)} aria-label="Cerrar"><X size={20} /></button></div>
          <form onSubmit={saveCourtNames}>{courtDrafts.map((name, index) => <div key={index}><label className="form-label" htmlFor={`court-name-${index}`}>Cancha {index + 1}</label><input id={`court-name-${index}`} value={name} onChange={(event) => setCourtDrafts((current) => current.map((item, itemIndex) => itemIndex === index ? event.target.value : item))} maxLength={60} required /></div>)}<div className="modal-actions"><button className="button button-primary" type="submit">Guardar nombres</button></div></form>
        </section>
      </div>}

      {notice && <div className="toast" role="status">{notice}</div>}
      <div className="mobile-bottom-note"><span className="summary-dot available-dot" /> Libre <span className="summary-dot booked-dot" /> Reservada <span className="summary-dot paid-dot" /> Pagada</div>
    </main>
  )
}
