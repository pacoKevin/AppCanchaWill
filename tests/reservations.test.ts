import { describe, expect, it } from 'vitest'
import {
  bookingInput,
  createTestEnvironment,
  loginAs,
} from './helpers/test-env'
import { expectAppError } from './helpers/assertions'

describe('reservation use cases', async () => {
  it('persists a reservation and retrieves it in the week agenda', async () => {
    const { container } = createTestEnvironment()
    const admin = await loginAs(container, 'admin')

    const created = await container.createReservation.execute(admin, bookingInput())
    expect(created).toMatchObject({
      dateKey: '2026-12-23',
      startTime: '18:00',
      endTime: '19:00',
      courtId: 0,
      client: 'Juan Pérez',
      depositCents: 150000,
      note: 'nota inicial',
      paid: false,
      special: false,
      seriesId: null,
      status: 'active',
    })

    const agenda = await container.getWeekAgenda.execute(admin, '2026-12-23')
    expect(agenda.weekStartKey).toBe('2026-12-21')
    expect(agenda.reservations).toHaveLength(1)
    expect(agenda.reservations[0].id).toBe(created.id)
  })

  it('rejects overlapping slots and allows contiguous ones across courts', async () => {
    const { container } = createTestEnvironment()
    const admin = await loginAs(container, 'admin')

    await container.createReservation.execute(admin, bookingInput())

    await expectAppError(
      async () =>
        await container.createReservation.execute(
          admin,
          bookingInput({ client: 'Otro cliente' }),
        ),
      'CONFLICT',
    )
    const next = await container.createReservation.execute(
      admin,
      bookingInput({ startTime: '19:00' }),
    )
    expect(next.startTime).toBe('19:00')
    const otherCourt = await container.createReservation.execute(
      admin,
      bookingInput({ courtId: 1 }),
    )
    expect(otherCourt.courtId).toBe(1)
  })

  it('detects overlapping special ranges on weekends and validates ranges', async () => {
    const { container } = createTestEnvironment()
    const admin = await loginAs(container, 'admin')

    const special = await container.createReservation.execute(
      admin,
      bookingInput({
        dateKey: '2026-12-26',
        startTime: '12:00',
        endTime: '14:00',
        courtId: 1,
        special: true,
        deposit: '',
      }),
    )
    expect(special.endTime).toBe('14:00')

    await expectAppError(
      async () =>
        await container.createReservation.execute(
          admin,
          bookingInput({
            dateKey: '2026-12-26',
            startTime: '13:00',
            endTime: '15:00',
            courtId: 1,
            special: true,
          }),
        ),
      'CONFLICT',
    )

    const contiguous = await container.createReservation.execute(
      admin,
      bookingInput({
        dateKey: '2026-12-26',
        startTime: '14:00',
        endTime: '16:00',
        courtId: 1,
        special: true,
      }),
    )
    expect(contiguous.startTime).toBe('14:00')

    await expectAppError(
      async () =>
        await container.createReservation.execute(
          admin,
          bookingInput({
            dateKey: '2026-12-26',
            startTime: '15:00',
            endTime: '14:00',
            courtId: 2,
            special: true,
          }),
        ),
      'VALIDATION',
    )
  })

  it('lets the operator create normal and special reservations', async () => {
    const { container } = createTestEnvironment()
    const operator = await loginAs(container, 'operator')

    const normal = await container.createReservation.execute(
      operator,
      bookingInput({ client: 'Cliente operador' }),
    )
    const special = await container.createReservation.execute(
      operator,
      bookingInput({
        dateKey: '2026-12-27',
        startTime: '10:00',
        endTime: '11:30',
        courtId: 2,
        client: 'Especial operador',
        special: true,
      }),
    )
    expect(normal.createdBy).toBe(operator.id)
    expect(special.special).toBe(true)
  })

  it('restricts operator edits to note and paid state, while admin edits everything', async () => {
    const { container } = createTestEnvironment()
    const admin = await loginAs(container, 'admin')
    const operator = await loginAs(container, 'operator')
    const created = await container.createReservation.execute(
      admin,
      bookingInput(),
    )

    const operatorUpdate = await container.updateReservation.execute(operator, {
      id: created.id,
      note: 'nota del operador',
      paid: true,
    })
    expect(operatorUpdate.note).toBe('nota del operador')
    expect(operatorUpdate.paid).toBe(true)

    await expectAppError(
      async () =>
        await container.updateReservation.execute(operator, {
          id: created.id,
          client: 'Cliente cambiado',
        }),
      'FORBIDDEN',
    )
    await expectAppError(
      async () =>
        await container.updateReservation.execute(operator, {
          id: created.id,
          deposit: '9999',
        }),
      'FORBIDDEN',
    )

    const adminUpdate = await container.updateReservation.execute(admin, {
      id: created.id,
      client: 'Cliente admin',
      deposit: '2000,50',
      note: 'nota admin',
      paid: false,
    })
    expect(adminUpdate).toMatchObject({
      client: 'Cliente admin',
      depositCents: 200050,
      note: 'nota admin',
      paid: false,
    })
  })

  it('prevents an operator from cancelling and lets admin cancel releasing the slot', async () => {
    const { container } = createTestEnvironment()
    const admin = await loginAs(container, 'admin')
    const operator = await loginAs(container, 'operator')
    const created = await container.createReservation.execute(
      admin,
      bookingInput(),
    )

    await expectAppError(
      async () => await container.cancelReservation.execute(operator, created.id),
      'FORBIDDEN',
    )

    await container.cancelReservation.execute(admin, created.id)
    const agenda = await container.getWeekAgenda.execute(admin, '2026-12-23')
    expect(agenda.reservations).toHaveLength(0)

    const replacement = await container.createReservation.execute(
      admin,
      bookingInput({ client: 'Nuevo cliente' }),
    )
    expect(replacement.status).toBe('active')
    await expectAppError(
      async () => await container.cancelReservation.execute(admin, created.id),
      'NOT_FOUND',
    )
  })

  it('does not allow moving a normal reservation to another slot', async () => {
    const { container } = createTestEnvironment()
    const admin = await loginAs(container, 'admin')
    const created = await container.createReservation.execute(
      admin,
      bookingInput(),
    )

    await expectAppError(
      async () =>
        await container.updateReservation.execute(admin, {
          id: created.id,
          startTime: '19:00',
        }),
      'VALIDATION',
    )
  })

  it('allows admin to move an existing special reservation and detects conflicts', async () => {
    const { container } = createTestEnvironment()
    const admin = await loginAs(container, 'admin')
    const special = await container.createReservation.execute(
      admin,
      bookingInput({
        dateKey: '2026-12-26',
        startTime: '12:00',
        endTime: '14:00',
        courtId: 0,
        special: true,
      }),
    )
    await container.createReservation.execute(
      admin,
      bookingInput({
        dateKey: '2026-12-26',
        startTime: '15:00',
        endTime: '16:00',
        courtId: 0,
        client: 'Otro',
        special: true,
      }),
    )

    await expectAppError(
      async () =>
        await container.updateReservation.execute(admin, {
          id: special.id,
          startTime: '15:30',
          endTime: '16:30',
        }),
      'CONFLICT',
    )

    const moved = await container.updateReservation.execute(admin, {
      id: special.id,
      startTime: '16:00',
      endTime: '17:00',
    })
    expect(moved.startTime).toBe('16:00')
    expect(moved.endTime).toBe('17:00')
  })
})
