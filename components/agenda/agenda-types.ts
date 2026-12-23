export interface SlotDescriptor {
  dateKey: string
  dayIndex: number
  dayName: string
  dayLabel: string
  time: string
  placeholder: boolean
  specialOnly: boolean
  courtId: number
  courtName: string
}

export interface CopiedReservation {
  client: string
  deposit: string
  note: string
  paid: boolean
}

export function slotBookingKey(
  dateKey: string,
  time: string,
  courtId: number,
): string {
  return `${dateKey}|${time}|${courtId}`
}

export function depositInputValue(cents: number | null): string {
  if (cents === null) return ''
  if (cents % 100 === 0) return String(cents / 100)
  return (cents / 100).toFixed(2)
}
