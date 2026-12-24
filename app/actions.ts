'use server'

import { redirect } from 'next/navigation'
import { revalidatePath } from 'next/cache'
import { isAppError } from '@/domain/errors'
import { formatShortDate } from '@/domain/schedule'
import type {
  ActionResult,
  LoginState,
  ResetPasswordState,
  SaveBookingPayload,
} from '@/lib/action-types'
import {
  clearRecoveryCookie,
  clearSessionCookie,
  getCurrentUser,
  getRecoveryToken,
  getSessionToken,
  setRecoveryCookie,
  setSessionCookie,
} from '@/lib/server/session'
import { getContainer } from '@/infrastructure/container'

function errorResult(error: unknown): ActionResult {
  if (isAppError(error)) {
    return { ok: false, error: error.message }
  }
  console.error(error)
  return {
    ok: false,
    error: 'Ocurrió un error inesperado. Intentá de nuevo.',
  }
}

export async function loginAction(
  _previousState: LoginState,
  formData: FormData,
): Promise<LoginState> {
  const role = formData.get('role')
  const password = formData.get('password')
  const container = await getContainer()
  let result
  try {
    result = await container.login.execute({ role, password })
  } catch (error) {
    if (isAppError(error)) return { error: error.message }
    console.error(error)
    return { error: 'No se pudo iniciar sesión. Intentá de nuevo.' }
  }
  if (result.kind === 'recovery') {
    await setRecoveryCookie(result.token)
    redirect('/restablecer')
  }
  await setSessionCookie(result.token)
  redirect('/agenda')
}

export async function resetPasswordAction(
  _previousState: ResetPasswordState,
  formData: FormData,
): Promise<ResetPasswordState> {
  const password = formData.get('password')
  const confirm = formData.get('confirmPassword')
  try {
    const token = await getRecoveryToken()
    const container = await getContainer()
    await container.completePasswordReset.execute(token, {
      password,
      confirm,
    })
  } catch (error) {
    if (isAppError(error)) {
      if (error.code === 'UNAUTHENTICATED') await clearRecoveryCookie()
      return { error: error.message }
    }
    console.error(error)
    return { error: 'No se pudo actualizar la contraseña. Intentá de nuevo.' }
  }
  await clearRecoveryCookie()
  redirect('/?reset=1')
}

export async function logoutAction(): Promise<void> {
  const token = await getSessionToken()
  const container = await getContainer()
  await container.logout.execute(token)
  await clearSessionCookie()
  redirect('/')
}

export async function saveBookingAction(
  payload: SaveBookingPayload,
): Promise<ActionResult> {
  const user = await getCurrentUser()
  if (!user) return { ok: false, error: 'Tu sesión expiró. Volvé a iniciar sesión.' }

  try {
    const container = await getContainer()
    let message: string
    if (payload.id !== undefined) {
      await container.updateReservation.execute(user, {
        id: payload.id,
        dateKey: payload.dateKey,
        startTime: payload.startTime,
        endTime: payload.endTime ?? null,
        courtId: payload.courtId,
        client: payload.client,
        deposit: payload.deposit,
        note: payload.note ?? '',
        paid: Boolean(payload.paid),
      })
      message = 'Reserva actualizada'
    } else if (payload.repeatWeekly) {
      await container.createSeries.execute(user, payload)
      message = 'Reserva guardada y repetida semanalmente'
    } else {
      await container.createReservation.execute(user, payload)
      message = 'Reserva guardada'
    }
    revalidatePath('/agenda')
    return { ok: true, message }
  } catch (error) {
    return errorResult(error)
  }
}

export async function cancelReservationAction(
  reservationId: number,
): Promise<ActionResult> {
  const user = await getCurrentUser()
  if (!user) return { ok: false, error: 'Tu sesión expiró. Volvé a iniciar sesión.' }
  try {
    const container = await getContainer()
    await container.cancelReservation.execute(user, reservationId)
    revalidatePath('/agenda')
    return { ok: true, message: 'Reserva cancelada' }
  } catch (error) {
    return errorResult(error)
  }
}

export async function truncateSeriesAction(
  seriesId: number,
  fromDateKey: string,
): Promise<ActionResult> {
  const user = await getCurrentUser()
  if (!user) return { ok: false, error: 'Tu sesión expiró. Volvé a iniciar sesión.' }
  try {
    const container = await getContainer()
    await container.truncateSeries.execute(user, { seriesId, fromDateKey })
    revalidatePath('/agenda')
    return {
      ok: true,
      message: `Serie truncada desde el ${formatShortDate(fromDateKey)}`,
    }
  } catch (error) {
    return errorResult(error)
  }
}

export async function cancelSeriesAction(
  seriesId: number,
): Promise<ActionResult> {
  const user = await getCurrentUser()
  if (!user) return { ok: false, error: 'Tu sesión expiró. Volvé a iniciar sesión.' }
  try {
    const container = await getContainer()
    await container.cancelSeries.execute(user, seriesId)
    revalidatePath('/agenda')
    return { ok: true, message: 'Serie cancelada' }
  } catch (error) {
    return errorResult(error)
  }
}

export async function toggleMaintenanceAction(
  courtId: number,
): Promise<ActionResult> {
  const user = await getCurrentUser()
  if (!user) return { ok: false, error: 'Tu sesión expiró. Volvé a iniciar sesión.' }
  try {
    const container = await getContainer()
    const result = await container.toggleMaintenance.execute(user, courtId)
    revalidatePath('/agenda')
    return {
      ok: true,
      message: result.active
        ? `${result.court.name} está en mantenimiento`
        : `${result.court.name} volvió a estar disponible`,
    }
  } catch (error) {
    return errorResult(error)
  }
}

export async function renameCourtsAction(
  names: string[],
): Promise<ActionResult> {
  const user = await getCurrentUser()
  if (!user) return { ok: false, error: 'Tu sesión expiró. Volvé a iniciar sesión.' }
  try {
    const container = await getContainer()
    await container.renameCourts.execute(user, names)
    revalidatePath('/agenda')
    return { ok: true, message: 'Nombres de canchas actualizados' }
  } catch (error) {
    return errorResult(error)
  }
}
