'use client'

import { useState, type FormEvent } from 'react'
import Link from 'next/link'
import { ArrowRight, CalendarDays, ClipboardList, Wrench } from 'lucide-react'
import { Button } from '@/components/ui/button'

export default function LoginScreen() {
  const [showNotice, setShowNotice] = useState(false)

  function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault()
    event.currentTarget.reset()
    setShowNotice(true)
  }

  return (
    <main className="login-shell">
      <section className="login-brand-panel" aria-labelledby="brand-title">
        <Link className="login-brand" href="/agenda" aria-label="Cancha Clara, ir a la agenda">
          <span className="login-brand-mark"><CalendarDays aria-hidden="true" /></span>
          <span>
            <strong id="brand-title">Cancha Clara</strong>
            <small>Gestión de turnos</small>
          </span>
        </Link>

        <div className="login-brand-copy">
          <p className="login-eyebrow">ORGANIZÁ CADA JORNADA</p>
          <h1>La agenda de tus canchas, en un solo lugar.</h1>
          <p className="login-brand-description">Reservas claras, turnos ordenados y más tiempo para que el club siga en movimiento.</p>
        </div>

        <ul className="login-feature-list" aria-label="Herramientas de gestión">
          <li><CalendarDays aria-hidden="true" /><span>Agenda semanal</span></li>
          <li><ClipboardList aria-hidden="true" /><span>Reservas y señas</span></li>
          <li><Wrench aria-hidden="true" /><span>Estado de cada cancha</span></li>
        </ul>
        <p className="login-brand-footer">Simple para el equipo. Clara para todos.</p>
      </section>

      <section className="login-content" aria-labelledby="login-title">
        <div className="login-form-wrap">
          <p className="login-form-eyebrow">ACCESO AL EQUIPO</p>
          <h2 id="login-title">Ingresar</h2>
          <p className="login-intro">Elegí tu perfil e ingresá tu contraseña para continuar.</p>

          <form className="login-form" onSubmit={handleSubmit}>
            <div className="login-field">
              <label htmlFor="login-role">Perfil</label>
              <select id="login-role" name="role" autoComplete="off" required defaultValue="">
                <option value="" disabled>Seleccioná Admin u Operador</option>
                <option value="admin">Admin</option>
                <option value="operator">Operador</option>
              </select>
            </div>

            <div className="login-field">
              <label htmlFor="login-password">Contraseña</label>
              <input id="login-password" name="password" type="password" autoComplete="off" placeholder="Ingresá tu contraseña" required />
            </div>

            <Button className="login-submit" type="submit">
              Continuar
              <ArrowRight aria-hidden="true" data-icon="inline-end" />
            </Button>
          </form>

          <p className="login-prototype-note">Esta pantalla es solo visual. No valida ni guarda credenciales y no protege la agenda.</p>
          {showNotice && <p className="login-feedback" role="status">El acceso todavía no está conectado; no se verificó tu contraseña.</p>}
          <Link className="login-agenda-link" href="/agenda">Abrir agenda demo <ArrowRight aria-hidden="true" /></Link>
        </div>
      </section>
    </main>
  )
}
