import { redirect } from 'next/navigation'
import ResetPasswordScreen from '@/components/reset-password-screen'
import { ROLE_LABELS } from '@/domain/types'
import { getContainer } from '@/infrastructure/container'
import { getRecoveryToken } from '@/lib/server/session'

export default async function ResetPasswordPage() {
  const token = await getRecoveryToken()
  const container = await getContainer()
  const user = await container.validatePasswordReset.execute(token)
  if (!user) redirect('/')
  return <ResetPasswordScreen roleLabel={ROLE_LABELS[user.role]} />
}
