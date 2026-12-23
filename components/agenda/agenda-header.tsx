'use client'

import Link from 'next/link'
import {
  CalendarDays,
  ChevronDown,
  Download,
  Plus,
  Settings2,
  Wrench,
} from 'lucide-react'
import { logoutAction } from '@/app/actions'
import { can } from '@/domain/permissions'
import { ROLE_LABELS, type User } from '@/domain/types'

interface AgendaHeaderProps {
  user: User
  menuOpen: boolean
  onToggleMenu: () => void
  onOpenSpecial: () => void
  onOpenMaintenance: () => void
  onOpenCourtNames: () => void
  onExport: () => void
}

export function AgendaHeader({
  user,
  menuOpen,
  onToggleMenu,
  onOpenSpecial,
  onOpenMaintenance,
  onOpenCourtNames,
  onExport,
}: AgendaHeaderProps) {
  const isAdmin = can(user.role, 'courts:rename')

  return (
    <header className="topbar">
      <Link className="brand" href="/agenda" aria-label="Cancha Clara, ir a la agenda">
        <span className="brand-mark">
          <CalendarDays size={21} strokeWidth={2.2} />
        </span>
        <span>
          <strong>Cancha Clara</strong>
          <small>Gestión de turnos</small>
        </span>
      </Link>

      <div className="header-actions">
        <div className="user-chip">
          <span className="avatar">{user.role === 'admin' ? 'A' : 'O'}</span>
          <span>{ROLE_LABELS[user.role]}</span>
        </div>

        <div className="options-menu-wrap">
          <button
            className="button button-outline options-button"
            type="button"
            aria-haspopup="menu"
            aria-expanded={menuOpen}
            onClick={onToggleMenu}
          >
            <Settings2 size={16} /> Opciones <ChevronDown size={16} />
          </button>

          {menuOpen && (
            <div className="header-dropdown" role="menu">
              <button
                type="button"
                role="menuitem"
                onClick={onOpenSpecial}
              >
                <Plus size={16} /> Turnos especiales
              </button>

              {isAdmin && (
                <>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={onOpenCourtNames}
                  >
                    <Settings2 size={16} /> Nombre de canchas
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={onOpenMaintenance}
                  >
                    <Wrench size={16} /> Mantenimiento de canchas
                  </button>
                  <button
                    type="button"
                    role="menuitem"
                    onClick={onExport}
                  >
                    <Download size={16} /> Exportar registros
                  </button>
                </>
              )}

              <form action={logoutAction}>
                <button type="submit" role="menuitem">
                  <span>Salir</span>
                </button>
              </form>
            </div>
          )}
        </div>
      </div>
    </header>
  )
}
