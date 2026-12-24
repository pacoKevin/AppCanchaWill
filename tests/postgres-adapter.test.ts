import { describe, expect, it } from 'vitest'
import { pgConfigFromUrl } from '@/infrastructure/persistence/postgres/config'
import {
  mapReservation,
  mapSeries,
} from '@/infrastructure/persistence/postgres/mappers'

describe('postgres connection config', () => {
  it('maps verify-full with sslrootcert=system to the Node CA store', () => {
    const config = pgConfigFromUrl(
      'postgresql://amplify_admin:secret@db.example.com:5432/app?sslmode=verify-full&sslrootcert=system&application_name=cancha',
    )

    expect(config.ssl).toEqual({ rejectUnauthorized: true })
    const connection = new URL(config.connectionString as string)
    expect(connection.searchParams.has('sslmode')).toBe(false)
    expect(connection.searchParams.has('sslrootcert')).toBe(false)
    expect(connection.searchParams.get('application_name')).toBe('cancha')
    expect(connection.hostname).toBe('db.example.com')
    expect(connection.port).toBe('5432')
    expect(connection.username).toBe('amplify_admin')
    expect(connection.password).toBe('secret')
    expect(connection.pathname).toBe('/app')
  })

  it('disables TLS for sslmode=disable and leaves unset sslmode undefined', () => {
    expect(
      pgConfigFromUrl('postgresql://user:pass@localhost:5432/app?sslmode=disable')
        .ssl,
    ).toBe(false)
    expect(
      pgConfigFromUrl('postgresql://user:pass@localhost:5432/app').ssl,
    ).toBeUndefined()
    expect(
      pgConfigFromUrl('postgresql://user:pass@localhost:5432/app?sslmode=no-verify')
        .ssl,
    ).toEqual({ rejectUnauthorized: false })
  })
})

describe('postgres row mappers', () => {
  it('converts timestamptz values to ISO strings and keeps booleans', () => {
    const createdAt = new Date('2026-12-23T18:00:00.000Z')
    const updatedAt = new Date('2026-12-23T19:30:00.000Z')

    const reservation = mapReservation({
      id: 7,
      date_key: '2026-12-23',
      start_time: '18:00',
      end_time: '19:00',
      court_id: 0,
      client: 'Juan Pérez',
      deposit_cents: 150000,
      note: 'nota',
      paid: true,
      special: false,
      series_id: null,
      series_color_index: null,
      status: 'active',
      created_by: 1,
      created_at: createdAt,
      updated_by: 2,
      updated_at: updatedAt,
    })

    expect(reservation).toMatchObject({
      id: 7,
      courtId: 0,
      paid: true,
      special: false,
      seriesId: null,
      seriesColorIndex: null,
      createdBy: 1,
      updatedBy: 2,
      createdAt: '2026-12-23T18:00:00.000Z',
      updatedAt: '2026-12-23T19:30:00.000Z',
    })

    const series = mapSeries({
      id: 3,
      court_id: 1,
      client: 'Ana',
      start_date: '2026-12-23',
      start_time: '20:00',
      weeks: 6,
      color_index: 4,
      state: 'active',
      truncated_from: null,
      created_by: 1,
      created_at: createdAt,
    })

    expect(series).toMatchObject({
      id: 3,
      colorIndex: 4,
      state: 'active',
      createdAt: '2026-12-23T18:00:00.000Z',
    })
  })
})
