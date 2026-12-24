import type { Role } from './types'
import { forbiddenError } from './errors'

export type Permission =
  | 'agenda:view'
  | 'reservation:create'
  | 'reservation:update_all'
  | 'reservation:update_limited'
  | 'reservation:cancel'
  | 'reservation:copy'
  | 'series:manage'
  | 'maintenance:manage'
  | 'courts:rename'
  | 'export:csv'

const ALL_PERMISSIONS: readonly Permission[] = [
  'agenda:view',
  'reservation:create',
  'reservation:update_all',
  'reservation:update_limited',
  'reservation:cancel',
  'reservation:copy',
  'series:manage',
  'maintenance:manage',
  'courts:rename',
  'export:csv',
]

const ROLE_PERMISSIONS: Record<Role, ReadonlySet<Permission>> = {
  admin: new Set(ALL_PERMISSIONS),
  operator: new Set<Permission>([
    'agenda:view',
    'reservation:create',
    'reservation:update_limited',
    'reservation:copy',
  ]),
}

export function can(role: Role, permission: Permission): boolean {
  return ROLE_PERMISSIONS[role]?.has(permission) ?? false
}

export function assertCan(role: Role, permission: Permission): void {
  if (!can(role, permission)) {
    throw forbiddenError()
  }
}

export function isAdminRole(role: Role): boolean {
  return role === 'admin'
}
