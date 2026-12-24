import { redirect } from 'next/navigation'
import LoginScreen from '@/components/login-screen'
import { getCurrentUser } from '@/lib/server/session'

export default async function HomePage({
  searchParams,
}: {
  searchParams: Promise<{ reset?: string }>
}) {
  const user = await getCurrentUser()
  if (user) redirect('/agenda')
  const { reset } = await searchParams
  return (
    <LoginScreen
      notice={
        reset === '1'
          ? 'Contraseña actualizada. Ingresá con tu nueva contraseña.'
          : ''
      }
    />
  )
}
