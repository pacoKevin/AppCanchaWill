export type AppErrorCode =
  | 'UNAUTHENTICATED'
  | 'FORBIDDEN'
  | 'VALIDATION'
  | 'CONFLICT'
  | 'NOT_FOUND'

export class AppError extends Error {
  constructor(
    public readonly code: AppErrorCode,
    message: string,
  ) {
    super(message)
    this.name = 'AppError'
  }
}

export function isAppError(error: unknown): error is AppError {
  return (
    typeof error === 'object' &&
    error !== null &&
    (error as { name?: unknown }).name === 'AppError' &&
    typeof (error as { code?: unknown }).code === 'string' &&
    typeof (error as { message?: unknown }).message === 'string'
  )
}

export function validationError(message: string): AppError {
  return new AppError('VALIDATION', message)
}

export function conflictError(message: string): AppError {
  return new AppError('CONFLICT', message)
}

export function forbiddenError(
  message = 'No tenés permiso para realizar esta acción',
): AppError {
  return new AppError('FORBIDDEN', message)
}

export function notFoundError(message: string): AppError {
  return new AppError('NOT_FOUND', message)
}
