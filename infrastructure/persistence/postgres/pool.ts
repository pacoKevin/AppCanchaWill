import { Pool } from 'pg'
import { createDatabaseConnector } from '@aws-amplifygen3/db-js'
import { pgConfigFromUrl } from './config'

export function usesPostgresDatabase(): boolean {
  return Boolean(
    process.env.DATABASE_URL ||
      process.env.AMPLIFY_BACKEND_BRANCH_ARN ||
      process.env.AMPLIFY_DATABASE_HOST ||
      process.env.AMPLIFY_BACKEND_URL,
  )
}

export async function createPostgresPool(): Promise<Pool> {
  const databaseUrl = process.env.DATABASE_URL
  const pool = databaseUrl
    ? new Pool(pgConfigFromUrl(databaseUrl))
    : new Pool(await createDatabaseConnector().pgConfig())
  pool.on('error', (error) => {
    console.error('PostgreSQL pool error', error)
  })
  return pool
}
