import { isAppError } from '@/domain/errors'
import { getContainer } from '@/infrastructure/container'
import { getCurrentUser } from '@/lib/server/session'

export async function GET() {
  const user = await getCurrentUser()
  if (!user) {
    return new Response('No autenticado', { status: 401 })
  }
  try {
    const container = await getContainer()
    const { filename, content } = await container.exportCsv.execute(user)
    return new Response(content, {
      status: 200,
      headers: {
        'Content-Type': 'text/csv; charset=utf-8',
        'Content-Disposition': `attachment; filename="${filename}"`,
        'Cache-Control': 'no-store',
      },
    })
  } catch (error) {
    if (isAppError(error) && error.code === 'FORBIDDEN') {
      return new Response('No autorizado', { status: 403 })
    }
    console.error(error)
    return new Response('No se pudo exportar', { status: 500 })
  }
}
