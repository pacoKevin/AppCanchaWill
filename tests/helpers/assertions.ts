import { expect } from 'vitest'
import { AppError } from '@/domain/errors'

export async function expectAppError(fn: () => unknown, code: string) {
  try {
    await fn()
  } catch (error) {
    expect(error).toBeInstanceOf(AppError)
    expect((error as AppError).code).toBe(code)
    return
  }
  throw new Error(`Expected AppError with code ${code}`)
}
