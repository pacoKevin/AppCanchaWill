import type { Role } from '@/domain/types'

export const DEFAULT_SEED_PASSWORDS: Record<Role, string> = {
  admin: 'admin1234',
  operator: 'operador1234',
}

export const DEFAULT_ACCESS_CODES: Record<Role, readonly string[]> = {
  admin: [
    'ADMIN-0001',
    'ADMIN-0002',
    'ADMIN-0003',
    'ADMIN-0004',
    'ADMIN-0005',
    'ADMIN-0006',
    'ADMIN-0007',
    'ADMIN-0008',
    'ADMIN-0009',
    'ADMIN-0010',
  ],
  operator: [
    'OPERADOR-0001',
    'OPERADOR-0002',
    'OPERADOR-0003',
    'OPERADOR-0004',
    'OPERADOR-0005',
    'OPERADOR-0006',
    'OPERADOR-0007',
    'OPERADOR-0008',
    'OPERADOR-0009',
    'OPERADOR-0010',
  ],
}
