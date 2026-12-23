'use client'

import { useActionState } from 'react'
import Link from 'next/link'
import {
  ArrowRight,
  CalendarDays,
  ClipboardList,
  Wrench,
} from 'lucide-react'
import { loginAction } from '@/app/actions'
import { Button } from '@/components/ui/button'
import type { LoginState } from '@/lib/action-types'

const INITIAL_STATE: LoginState = { error: '' }

export default function LoginScreen() {
  const [state, formAction, isPending] = useActionState(
    loginAction,
    INITIAL_STATE,
  )

  return (
    <main className="login-shell">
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
            Reservas claras, turnos ordenados y más tiempo para que el club
            siga en movimiento.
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

      <section className="login-content" aria-labelledby="login-title">
        <div className="login-form-wrap">
          <p className="login-form-eyebrow">ACCESO AL EQUIPO</p>
          <h2 id="login-title">Ingresar</h2>
          <p className="login-intro">
            Elegí tu perfil e ingresá tu contraseña para continuar.
          </p>

          <form className="login-form" action={formAction}>
            <div className="login-field">
              <label htmlFor="login-role">Perfil</label>
              <select
                id="login-role"
                name="role"
                autoComplete="off"
                required
                defaultValue=""
                disabled={isPending}
              >
                <option value="" disabled>
                  Seleccioná Admin u Operador
                </option>
                <option value="admin">Admin</option>
                <option value="operator">Operador</option>
              </select>
            </div>

            <div className="login-field">
              <label htmlFor="login-password">Contraseña</label>
              <input
                id="login-password"
                name="password"
                type="password"
                autoComplete="off"
                placeholder="Ingresá tu contraseña"
                required
                disabled={isPending}
              />
            </div>

            <Button
              className="login-submit"
              type="submit"
              disabled={isPending}
            >
              {isPending ? 'Ingresando…' : 'Continuar'}
              <ArrowRight aria-hidden="true" data-icon="inline-end" />
            </Button>
          </form>

          {state.error && (
            <p className="login-feedback" role="alert">
              {state.error}
            </p>
          )}
        </div>
      </section>
    </main>
  )
}
