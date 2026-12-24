import { describe, expect, it } from 'vitest'
import {
  bookingInput,
  createTestEnvironment,
  loginAs,
} from './helpers/test-env'
import { expectAppError } from './helpers/assertions'

describe('courts, maintenance and CSV export', async () => {
  it('lets admin rename the three persisted courts and forbids operator', async () => {
    const { container } = createTestEnvironment()
    const admin = await loginAs(container, 'admin')
    const operator = await loginAs(container, 'operator')

    const names = ['Fútbol 5 A', 'Fútbol 5 B', 'Fútbol 7']
    const updated = await container.renameCourts.execute(admin, names)
    expect(updated.map((court) => court.name)).toEqual(names)

    const agenda = await container.getWeekAgenda.execute(admin, '2026-12-23')
    expect(agenda.courts.map((court) => court.name)).toEqual(names)

    await expectAppError(
      async () => await container.renameCourts.execute(operator, names),
      'FORBIDDEN',
    )
    await expectAppError(
      async () => await container.renameCourts.execute(admin, ['Solo una', 'y otra']),
      'VALIDATION',
    )
  })

  it('toggles maintenance per court, blocks new bookings and keeps existing editable', async () => {
    const { container } = createTestEnvironment()
    const admin = await loginAs(container, 'admin')
    const operator = await loginAs(container, 'operator')
    const existing = await container.createReservation.execute(admin, bookingInput())

    const toggled = await container.toggleMaintenance.execute(admin, 0)
    expect(toggled.active).toBe(true)

    expect((await container.getWeekAgenda.execute(admin)).maintenance).toEqual([
      expect.objectContaining({ courtId: 0 }),
    ])

    await expectAppError(
      async () =>
        await container.createReservation.execute(
          admin,
          bookingInput({ startTime: '19:00', client: 'Bloqueado' }),
        ),
      'CONFLICT',
    )
    await expectAppError(
      async () =>
        await container.createReservation.execute(
          admin,
          bookingInput({ startTime: '19:00', courtId: 0, client: 'Otra cancha no' }),
        ),
      'CONFLICT',
    )

    const edited = await container.updateReservation.execute(operator, {
      id: existing.id,
      note: 'puede editarse en mantenimiento',
      paid: true,
    })
    expect(edited.note).toBe('puede editarse en mantenimiento')

    await expectAppError(
      async () => await container.toggleMaintenance.execute(operator, 0),
      'FORBIDDEN',
    )

    const off = await container.toggleMaintenance.execute(admin, 0)
    expect(off.active).toBe(false)
    expect((await container.getWeekAgenda.execute(admin)).maintenance).toEqual([])

    const allowed = await container.createReservation.execute(
      admin,
      bookingInput({ startTime: '19:00', client: 'Ya se puede' }),
    )
    expect(allowed.startTime).toBe('19:00')
  })

  it('exports only active reservations as admin with BOM and semicolon CSV', async () => {
    const { container } = createTestEnvironment()
    const admin = await loginAs(container, 'admin')
    const operator = await loginAs(container, 'operator')

    const active = await container.createReservation.execute(
      admin,
      bookingInput({ client: 'Juan "El Diez" Pérez' }),
    )
    const cancelled = await container.createReservation.execute(
      admin,
      bookingInput({ startTime: '19:00', client: 'Cancelado' }),
    )
    await container.cancelReservation.execute(admin, cancelled.id)
    await container.createReservation.execute(
      admin,
      bookingInput({
        dateKey: '2026-12-26',
        startTime: '12:00',
        endTime: '14:00',
        courtId: 1,
        client: 'Sábado especial',
        special: true,
        deposit: '',
        paid: true,
      }),
    )

    const result = await container.exportCsv.execute(admin)
    expect(result.filename).toMatch(/^reservas-\d{4}-\d{2}-\d{2}\.csv$/)
    expect(result.content.startsWith('\uFEFF')).toBe(true)

    const lines = result.content.replace('\uFEFF', '').split('\n')
    expect(lines[0]).toBe(
      '"Día";"Horario";"Cancha";"Cliente";"Seña";"Pagado";"Nota"',
    )
    expect(lines).toHaveLength(3)
    expect(lines[1]).toBe(
      '"Miércoles 23/12/2026";"18:00";"Cancha 1";"Juan ""El Diez"" Pérez";"$1.500";"No";"nota inicial"',
    )
    expect(lines[2]).toContain(
      '"Sábado 26/12/2026";"12:00-14:00";"Cancha 2";"Sábado especial";"Sin seña";"Sí"',
    )
    expect(result.content).not.toContain('Cancelado')

    await expectAppError(async () => await container.exportCsv.execute(operator), 'FORBIDDEN')
    expect(active.status).toBe('active')
  })
})
