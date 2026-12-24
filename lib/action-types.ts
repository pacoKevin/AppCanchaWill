export interface LoginState {
  error: string
}

export interface ResetPasswordState {
  error: string
}

export type ActionResult =
  | { ok: true; message: string }
  | { ok: false; error: string }

export interface SaveBookingPayload {
  id?: number
  dateKey: string
  startTime: string
  courtId: number
  client: string
  deposit?: unknown
  note?: string
  paid?: boolean
  special?: boolean
  endTime?: string | null
  repeatWeekly?: boolean
  seriesColor?: number
}
