import { cookies } from 'next/headers'
import { redirect } from 'next/navigation'
import type { User } from '@/domain/types'
import { getContainer } from '@/infrastructure/container'

export const SESSION_COOKIE = 'cancha_session'
const SESSION_MAX_AGE = 7 * 24 * 60 * 60
export const RECOVERY_COOKIE = 'cancha_recovery'
const RECOVERY_MAX_AGE = 10 * 60

const COOKIE_BASE = {
  httpOnly: true,
  sameSite: 'lax' as const,
  secure: process.env.NODE_ENV === 'production',
  path: '/',
}

export async function getSessionToken(): Promise<string | null> {
  const store = await cookies()
  return store.get(SESSION_COOKIE)?.value ?? null
}

export async function setSessionCookie(token: string): Promise<void> {
  const store = await cookies()
  store.set(SESSION_COOKIE, token, {
    ...COOKIE_BASE,
    maxAge: SESSION_MAX_AGE,
  })
}

export async function clearSessionCookie(): Promise<void> {
  const store = await cookies()
  store.delete(SESSION_COOKIE)
}

export async function getRecoveryToken(): Promise<string | null> {
  const store = await cookies()
  return store.get(RECOVERY_COOKIE)?.value ?? null
}

export async function setRecoveryCookie(token: string): Promise<void> {
  const store = await cookies()
  store.set(RECOVERY_COOKIE, token, {
    ...COOKIE_BASE,
    maxAge: RECOVERY_MAX_AGE,
  })
}

export async function clearRecoveryCookie(): Promise<void> {
  const store = await cookies()
  store.delete(RECOVERY_COOKIE)
}

export async function getCurrentUser(): Promise<User | null> {
  const token = await getSessionToken()
  if (!token) return null
  const container = await getContainer()
  return container.authenticate.execute(token)
}

export async function requireUser(): Promise<User> {
  const user = await getCurrentUser()
  if (!user) redirect('/')
  return user
}
