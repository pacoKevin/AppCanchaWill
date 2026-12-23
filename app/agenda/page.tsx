import { AgendaWorkspace } from '@/components/agenda/agenda-workspace'
import { getContainer } from '@/infrastructure/container'
import { requireUser } from '@/lib/server/session'

export default async function AgendaPage({
  searchParams,
}: {
  searchParams: Promise<{ week?: string }>
}) {
  const user = await requireUser()
  const { week } = await searchParams
  const agenda = getContainer().getWeekAgenda.execute(user, week)
  return <AgendaWorkspace user={user} agenda={agenda} />
}
