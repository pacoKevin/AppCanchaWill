import { readFileSync } from 'node:fs'
import type { PoolConfig } from 'pg'

export function pgConfigFromUrl(databaseUrl: string): PoolConfig {
  const url = new URL(databaseUrl)
  const params = url.searchParams
  const sslMode = params.get('sslmode')
  const rootCert = params.get('sslrootcert')

  params.delete('sslmode')
  params.delete('sslrootcert')
  url.search = params.toString()

  let ssl: PoolConfig['ssl']
  if (sslMode === 'disable') {
    ssl = false
  } else if (sslMode === 'no-verify') {
    ssl = { rejectUnauthorized: false }
  } else if (sslMode !== null || rootCert !== null) {
    const ca =
      rootCert && rootCert !== 'system' ? readFileSync(rootCert, 'utf8') : undefined
    ssl = ca
      ? { rejectUnauthorized: true, ca }
      : { rejectUnauthorized: sslMode !== 'require' }
  }

  return {
    connectionString: url.toString(),
    ...(ssl === undefined ? {} : { ssl }),
  }
}
