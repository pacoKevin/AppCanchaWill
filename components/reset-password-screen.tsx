'use client'

import { useActionState } from 'react'
import Link from 'next/link'
import { ArrowRight } from 'lucide-react'
import { resetPasswordAction } from '@/app/actions'
import { Button } from '@/components/ui/button'
import type { ResetPasswordState } from '@/lib/action-types'
import { LoginBrandPanel } from './login-brand-panel'

const INITIAL_STATE: ResetPasswordState = { error: '' }

export default function ResetPasswordScreen({
  roleLabel,
}: {
  roleLabel: string
}) {
  const [state, formAction, isPending] = useActionState(
    resetPasswordAction,
    INITIAL_STATE,
  )

  return (
    <main className="login-shell">
      <LoginBrandPanel />

      <section className="login-content" aria-labelledby="reset-title">
        <div className="login-form-wrap">
          <p className="login-form-eyebrow">
            RECUPERAR ACCESO · {roleLabel.toUpperCase()}
          </p>
          <h2 id="reset-title">Nueva contraseña</h2>
          <p className="login-intro">
            El código ya fue usado. Definí una contraseña nueva de al menos 8
            caracteres.
          </p>

          <form className="login-form" action={formAction}>
            <div className="login-field">
              <label htmlFor="reset-password">Contraseña nueva</label>
              <input
                id="reset-password"
                name="password"
                type="password"
                autoComplete="new-password"
                placeholder="Mínimo 8 caracteres"
                minLength={8}
                required
                disabled={isPending}
              />
            </div>

            <div className="login-field">
              <label htmlFor="reset-confirm">Repetir contraseña</label>
              <input
                id="reset-confirm"
                name="confirmPassword"
                type="password"
                autoComplete="new-password"
                placeholder="Repetí la contraseña"
                minLength={8}
                required
                disabled={isPending}
              />
            </div>

            <Button
              className="login-submit"
              type="submit"
              disabled={isPending}
            >
              {isPending ? 'Guardando…' : 'Guardar contraseña'}
              <ArrowRight aria-hidden="true" data-icon="inline-end" />
            </Button>
          </form>

          {state.error && (
            <p className="login-feedback" role="alert">
              {state.error}
            </p>
          )}

          <p className="login-hint">
            <Link href="/">Volver al inicio de sesión</Link>
          </p>
        </div>
      </section>
    </main>
  )
}
