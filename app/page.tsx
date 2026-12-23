import { redirect } from 'next/navigation'
import LoginScreen from '@/components/login-screen'
import { getCurrentUser } from '@/lib/server/session'

export default async function HomePage() {
  const user = await getCurrentUser()
  if (user) redirect('/agenda')
  return <LoginScreen />
}
