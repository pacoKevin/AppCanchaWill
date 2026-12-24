import Link from 'next/link'
import { CalendarDays, ClipboardList, Wrench } from 'lucide-react'

export function LoginBrandPanel() {
  return (
    <section className="login-brand-panel" aria-labelledby="brand-title">
      <Link
        className="login-brand"
        href="/"
        aria-label="Cancha Clara, inicio"
      >
        <span className="login-brand-mark">
          <CalendarDays aria-hidden="true" />
        </span>
        <span>
          <strong id="brand-title">Cancha Clara</strong>
          <small>Gestión de turnos</small>
        </span>
      </Link>

      <div className="login-brand-copy">
        <p className="login-eyebrow">ORGANIZÁ CADA JORNADA</p>
        <h1>La agenda de tus canchas, en un solo lugar.</h1>
        <p className="login-brand-description">
          Reservas claras, turnos ordenados y más tiempo para que el club siga
          en movimiento.
        </p>
      </div>

      <ul className="login-feature-list" aria-label="Herramientas de gestión">
        <li>
          <CalendarDays aria-hidden="true" />
          <span>Agenda semanal</span>
        </li>
        <li>
          <ClipboardList aria-hidden="true" />
          <span>Reservas y señas</span>
        </li>
        <li>
          <Wrench aria-hidden="true" />
          <span>Estado de cada cancha</span>
        </li>
      </ul>
      <p className="login-brand-footer">
        Simple para el equipo. Clara para todos.
      </p>
    </section>
  )
}
