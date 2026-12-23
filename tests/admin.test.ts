import { describe, expect, it } from 'vitest'
import {
  bookingInput,
  createTestEnvironment,
  loginAs,
} from './helpers/test-env'
import { expectAppError } from './helpers/assertions'

describe('courts, maintenance and CSV export', () => {
  it('lets admin rename the three persisted courts and forbids operator', async () => {
    const { container } = createTestEnvironment()
    const admin = await loginAs(container, 'admin')
    const operator = await loginAs(container, 'operator')

    const names = ['Fútbol 5 A', 'Fútbol 5 B', 'Fútbol 7']
    const updated = container.renameCourts.execute(admin, names)
    expect(updated.map((court) => court.name)).toEqual(names)

    const agenda = container.getWeekAgenda.execute(admin, '2026-12-23')
    expect(agenda.courts.map((court) => court.name)).toEqual(names)

    expectAppError(
      () => container.renameCourts.execute(operator, names),
      'FORBIDDEN',
    )
    expectAppError(
      () => container.renameCourts.execute(admin, ['Solo una', 'y otra']),
      'VALIDATION',
    )
  })

  it('toggles maintenance per court, blocks new bookings and keeps existing editable', async () => {
    const { container } = createTestEnvironment()
    const admin = await loginAs(container, 'admin')
    const operator = await loginAs(container, 'operator')
    const existing = container.createReservation.execute(admin, bookingInput())

    const toggled = container.toggleMaintenance.execute(admin, 0)
    expect(toggled.active).toBe(true)

    expect(container.getWeekAgenda.execute(admin).maintenance).toEqual([
      expect.objectContaining({ courtId: 0 }),
    ])

    expectAppError(
      () =>
        container.createReservation.execute(
          admin,
          bookingInput({ startTime: '19:00', client: 'Bloqueado' }),
        ),
      'CONFLICT',
    )
    expectAppError(
      () =>
        container.createReservation.execute(
          admin,
          bookingInput({ startTime: '19:00', courtId: 0, client: 'Otra cancha no' }),
        ),
      'CONFLICT',
    )

    const edited = container.updateReservation.execute(operator, {
      id: existing.id,
      note: 'puede editarse en mantenimiento',
      paid: true,
    })
    expect(edited.note).toBe('puede editarse en mantenimiento')

    expectAppError(
      () => container.toggleMaintenance.execute(operator, 0),
      'FORBIDDEN',
    )

    const off = container.toggleMaintenance.execute(admin, 0)
    expect(off.active).toBe(false)
    expect(container.getWeekAgenda.execute(admin).maintenance).toEqual([])

    const allowed = container.createReservation.execute(
      admin,
      bookingInput({ startTime: '19:00', client: 'Ya se puede' }),
    )
    expect(allowed.startTime).toBe('19:00')
  })

  it('exports only active reservations as admin with BOM and semicolon CSV', async () => {
    const { container } = createTestEnvironment()
    const admin = await loginAs(container, 'admin')
    const operator = await loginAs(container, 'operator')

    const active = container.createReservation.execute(
      admin,
      bookingInput({ client: 'Juan "El Diez" Pérez' }),
    )
    const cancelled = container.createReservation.execute(
      admin,
      bookingInput({ startTime: '19:00', client: 'Cancelado' }),
    )
    container.cancelReservation.execute(admin, cancelled.id)
    container.createReservation.execute(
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

    const result = container.exportCsv.execute(admin)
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

    expectAppError(() => container.exportCsv.execute(operator), 'FORBIDDEN')
    expect(active.status).toBe('active')
  })
})
