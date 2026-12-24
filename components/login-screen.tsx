'use client'

import { useActionState } from 'react'
import { ArrowRight } from 'lucide-react'
import { loginAction } from '@/app/actions'
import { Button } from '@/components/ui/button'
import type { LoginState } from '@/lib/action-types'
import { LoginBrandPanel } from './login-brand-panel'

const INITIAL_STATE: LoginState = { error: '' }

interface LoginScreenProps {
  notice?: string
}

export default function LoginScreen({ notice = '' }: LoginScreenProps) {
  const [state, formAction, isPending] = useActionState(
    loginAction,
    INITIAL_STATE,
  )

  return (
    <main className="login-shell">
      <LoginBrandPanel />

      <section className="login-content" aria-labelledby="login-title">
        <div className="login-form-wrap">
          <p className="login-form-eyebrow">ACCESO AL EQUIPO</p>
          <h2 id="login-title">Ingresar</h2>
          <p className="login-intro">
            Elegí tu perfil e ingresá tu contraseña para continuar.
          </p>

          {notice && (
            <p className="login-feedback login-feedback-success" role="status">
              {notice}
            </p>
          )}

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
                placeholder="Ingresá tu contraseña o código"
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

          <p className="login-hint">
            Si tenés un código de recuperación, ingresalo en el campo
            Contraseña.
          </p>
        </div>
      </section>
    </main>
  )
}
