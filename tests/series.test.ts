import { mkdtempSync, rmSync } from 'node:fs'
import { tmpdir } from 'node:os'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { describe, expect, it } from 'vitest'
import { createContainer } from '@/infrastructure/container'
import { openDatabase } from '@/infrastructure/persistence/sqlite/database'
import {
  TEST_PASSWORDS,
  bookingInput,
  createTestEnvironment,
  loginAs,
} from './helpers/test-env'
import { expectAppError } from './helpers/assertions'

const SERIES_START = '2026-12-23'

describe('recurring series use cases', () => {
  it('creates a series with six inclusive weekly occurrences owned by one series id', async () => {
    const { container } = createTestEnvironment()
    const admin = await loginAs(container, 'admin')

    const result = container.createSeries.execute(admin, bookingInput())
    expect(result.series.state).toBe('active')
    expect(result.series.weeks).toBe(6)
    expect(result.reservations).toHaveLength(6)
    expect(result.reservations.map((reservation) => reservation.dateKey)).toEqual([
      '2026-12-23',
      '2026-12-30',
      '2027-01-06',
      '2027-01-13',
      '2027-01-20',
      '2027-01-27',
    ])
    expect(
      result.reservations.every(
        (reservation) => reservation.seriesId === result.series.id,
      ),
    ).toBe(true)

    const [first, ...future] = result.reservations
    expect(first).toMatchObject({
      client: 'Juan Pérez',
      depositCents: 150000,
      note: 'nota inicial',
      paid: false,
    })
    for (const occurrence of future) {
      expect(occurrence).toMatchObject({
        client: 'Juan Pérez',
        depositCents: null,
        note: '',
        paid: false,
        status: 'active',
      })
    }
    expect(first.seriesId).toBe(result.series.id)
  })

  it('persists the selected color for the series and all its occurrences', async () => {
    const { container } = createTestEnvironment()
    const admin = await loginAs(container, 'admin')

    const result = container.createSeries.execute(
      admin,
      bookingInput({ seriesColor: 4 }),
    )

    expect(result.series.colorIndex).toBe(4)
    expect(
      result.reservations.every(
        (reservation) => reservation.seriesColorIndex === 4,
      ),
    ).toBe(true)
    expect(
      container.repositories.series.findById(result.series.id)?.colorIndex,
    ).toBe(4)
    const laterWeek = container.getWeekAgenda.execute(admin, '2027-01-06')
    expect(laterWeek.reservations[0]?.seriesColorIndex).toBe(4)
  })

  it('defaults the series color to the first palette color when omitted', async () => {
    const { container } = createTestEnvironment()
    const admin = await loginAs(container, 'admin')

    const result = container.createSeries.execute(admin, bookingInput())

    expect(result.series.colorIndex).toBe(0)
    expect(
      result.reservations.every(
        (reservation) => reservation.seriesColorIndex === 0,
      ),
    ).toBe(true)
  })

  it('rejects invalid series colors without creating any series', async () => {
    const { container } = createTestEnvironment()
    const admin = await loginAs(container, 'admin')

    for (const seriesColor of [10, -1, 'blue']) {
      expectAppError(
        () =>
          container.createSeries.execute(admin, bookingInput({ seriesColor })),
        'VALIDATION',
      )
    }
    expect(container.repositories.series.count()).toBe(0)
    expect(
      container.getWeekAgenda.execute(admin, SERIES_START).reservations,
    ).toHaveLength(0)
  })

  it('leaves seriesColorIndex null for a single reservation', async () => {
    const { container } = createTestEnvironment()
    const admin = await loginAs(container, 'admin')

    const created = container.createReservation.execute(admin, bookingInput())

    expect(created.seriesColorIndex).toBeNull()
    expect(
      container.getWeekAgenda.execute(admin, SERIES_START).reservations[0]
        ?.seriesColorIndex,
    ).toBeNull()
  })

  it('migrates an existing database by adding the nullable series color column', () => {
    const tempDir = mkdtempSync(
      path.join(tmpdir(), 'cancha-clara-series-color-'),
    )
    const dbPath = path.join(tempDir, 'legacy.db')
    try {
      const legacy = new DatabaseSync(dbPath)
      legacy.exec(`
        CREATE TABLE series (
          id INTEGER PRIMARY KEY AUTOINCREMENT,
          court_id INTEGER NOT NULL,
          client TEXT NOT NULL,
          start_date TEXT NOT NULL,
          start_time TEXT NOT NULL,
          weeks INTEGER NOT NULL,
          state TEXT NOT NULL CHECK (state IN ('active', 'truncated', 'cancelled')),
          truncated_from TEXT,
          created_by INTEGER NOT NULL,
          created_at TEXT NOT NULL
        );
        INSERT INTO series (
          court_id, client, start_date, start_time, weeks, state,
          truncated_from, created_by, created_at
        ) VALUES (0, 'Serie vieja', '2026-12-23', '18:00', 6, 'active', NULL, 1, '2026-12-01T00:00:00.000Z');
      `)
      legacy.close()

      const db = openDatabase(dbPath, { seedPasswords: TEST_PASSWORDS })
      try {
        const columns = db
          .prepare('PRAGMA table_info(series)')
          .all() as unknown as { name: string }[]
        expect(columns.some((column) => column.name === 'color_index')).toBe(
          true,
        )
        const container = createContainer(db)
        expect(container.repositories.series.findById(1)).toMatchObject({
          client: 'Serie vieja',
          colorIndex: null,
        })
      } finally {
        db.close()
      }
    } finally {
      rmSync(tempDir, { recursive: true, force: true })
    }
  })

  it('is atomic: one conflicting future week prevents creating any occurrence', async () => {
    const { container } = createTestEnvironment()
    const admin = await loginAs(container, 'admin')

    container.createReservation.execute(
      admin,
      bookingInput({ dateKey: '2027-01-06', client: 'Ocupa la tercera' }),
    )

    expectAppError(
      () => container.createSeries.execute(admin, bookingInput()),
      'CONFLICT',
    )

    const seriesCount = container.repositories.series.count()
    expect(seriesCount).toBe(0)
    const firstWeek = container.getWeekAgenda.execute(admin, SERIES_START)
    expect(firstWeek.reservations).toHaveLength(0)
    const thirdWeek = container.getWeekAgenda.execute(admin, '2027-01-06')
    expect(thirdWeek.reservations).toHaveLength(1)
  })

  it('blocks series creation when the court is under maintenance', async () => {
    const { container } = createTestEnvironment()
    const admin = await loginAs(container, 'admin')
    container.toggleMaintenance.execute(admin, 0)

    expectAppError(
      () => container.createSeries.execute(admin, bookingInput()),
      'CONFLICT',
    )
    expect(container.repositories.series.count()).toBe(0)
  })

  it('forbids operators from managing series and forbids repeating special turns', async () => {
    const { container } = createTestEnvironment()
    const admin = await loginAs(container, 'admin')
    const operator = await loginAs(container, 'operator')

    expectAppError(
      () => container.createSeries.execute(operator, bookingInput()),
      'FORBIDDEN',
    )
    expectAppError(
      () =>
        container.createSeries.execute(
          admin,
          bookingInput({
            dateKey: '2026-12-26',
            startTime: '12:00',
            endTime: '14:00',
            special: true,
          }),
        ),
      'VALIDATION',
    )
  })

  it('truncates a series from a date keeping earlier occurrences active', async () => {
    const { container } = createTestEnvironment()
    const admin = await loginAs(container, 'admin')
    const operator = await loginAs(container, 'operator')
    const result = container.createSeries.execute(admin, bookingInput())

    expectAppError(
      () =>
        container.truncateSeries.execute(operator, {
          seriesId: result.series.id,
          fromDateKey: '2027-01-06',
        }),
      'FORBIDDEN',
    )

    container.truncateSeries.execute(admin, {
      seriesId: result.series.id,
      fromDateKey: '2027-01-06',
    })

    const series = container.repositories.series.findById(result.series.id)
    expect(series).toMatchObject({
      state: 'truncated',
      truncatedFrom: '2027-01-06',
    })

    const secondWeek = container.getWeekAgenda.execute(admin, '2026-12-30')
    expect(secondWeek.reservations).toHaveLength(1)
    const cutoffWeek = container.getWeekAgenda.execute(admin, '2027-01-06')
    expect(cutoffWeek.reservations).toHaveLength(0)
    const lastWeek = container.getWeekAgenda.execute(admin, '2027-01-27')
    expect(lastWeek.reservations).toHaveLength(0)
  })

  it('cancels a whole series and rejects cancelling an already cancelled one', async () => {
    const { container } = createTestEnvironment()
    const admin = await loginAs(container, 'admin')
    const result = container.createSeries.execute(admin, bookingInput())

    container.cancelSeries.execute(admin, result.series.id)
    expect(container.repositories.series.findById(result.series.id)?.state).toBe(
      'cancelled',
    )
    for (const reservation of result.reservations) {
      expect(
        container.repositories.reservations.findById(reservation.id)?.status,
      ).toBe('cancelled')
    }
    expectAppError(
      () => container.cancelSeries.execute(admin, result.series.id),
      'CONFLICT',
    )
  })

  it('cancels a single occurrence without cancelling its siblings and edits stay isolated', async () => {
    const { container } = createTestEnvironment()
    const admin = await loginAs(container, 'admin')
    const operator = await loginAs(container, 'operator')
    const result = container.createSeries.execute(admin, bookingInput())

    const [first, second] = result.reservations
    container.cancelReservation.execute(admin, first.id)
    expect(
      container.repositories.reservations.findById(first.id)?.status,
    ).toBe('cancelled')
    expect(
      container.repositories.reservations.findById(second.id)?.status,
    ).toBe('active')
    expect(container.repositories.series.findById(result.series.id)?.state).toBe(
      'active',
    )

    container.updateReservation.execute(operator, {
      id: second.id,
      note: 'solo esta semana',
      paid: true,
    })
    expect(container.repositories.reservations.findById(second.id)).toMatchObject(
      { note: 'solo esta semana', paid: true },
    )
    expect(container.repositories.reservations.findById(result.reservations[2].id)).toMatchObject(
      { note: '', paid: false },
    )
  })
})
