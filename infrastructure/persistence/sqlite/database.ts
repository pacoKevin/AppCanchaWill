import { mkdirSync } from 'node:fs'
import path from 'node:path'
import { DatabaseSync } from 'node:sqlite'
import { ScryptPasswordHasher } from '@/infrastructure/crypto/node-security'
import type { Role } from '@/domain/types'

export const DEFAULT_SEED_PASSWORDS: Record<Role, string> = {
  admin: 'admin1234',
  operator: 'operador1234',
}

export interface OpenDatabaseOptions {
  seedPasswords?: Partial<Record<Role, string>>
}

const SCHEMA = `
CREATE TABLE IF NOT EXISTS users (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  role TEXT NOT NULL UNIQUE CHECK (role IN ('admin', 'operator')),
  password_hash TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS sessions (
  token_hash TEXT PRIMARY KEY,
  user_id INTEGER NOT NULL REFERENCES users(id) ON DELETE CASCADE,
  expires_at TEXT NOT NULL,
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS courts (
  id INTEGER PRIMARY KEY,
  name TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS series (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  court_id INTEGER NOT NULL REFERENCES courts(id),
  client TEXT NOT NULL,
  start_date TEXT NOT NULL,
  start_time TEXT NOT NULL,
  weeks INTEGER NOT NULL,
  state TEXT NOT NULL CHECK (state IN ('active', 'truncated', 'cancelled')),
  truncated_from TEXT,
  created_by INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL
);

CREATE TABLE IF NOT EXISTS reservations (
  id INTEGER PRIMARY KEY AUTOINCREMENT,
  date_key TEXT NOT NULL,
  start_time TEXT NOT NULL,
  end_time TEXT NOT NULL,
  court_id INTEGER NOT NULL REFERENCES courts(id),
  client TEXT NOT NULL,
  deposit_cents INTEGER,
  note TEXT NOT NULL DEFAULT '',
  paid INTEGER NOT NULL DEFAULT 0 CHECK (paid IN (0, 1)),
  special INTEGER NOT NULL DEFAULT 0 CHECK (special IN (0, 1)),
  series_id INTEGER REFERENCES series(id),
  status TEXT NOT NULL DEFAULT 'active' CHECK (status IN ('active', 'cancelled')),
  created_by INTEGER NOT NULL REFERENCES users(id),
  created_at TEXT NOT NULL,
  updated_by INTEGER REFERENCES users(id),
  updated_at TEXT NOT NULL
);

CREATE INDEX IF NOT EXISTS idx_reservations_date_key
  ON reservations(date_key);
CREATE INDEX IF NOT EXISTS idx_reservations_series_id
  ON reservations(series_id);
CREATE UNIQUE INDEX IF NOT EXISTS idx_reservations_active_slot
  ON reservations(date_key, start_time, court_id)
  WHERE status = 'active';

CREATE TABLE IF NOT EXISTS maintenance (
  court_id INTEGER PRIMARY KEY REFERENCES courts(id) ON DELETE CASCADE,
  started_on TEXT NOT NULL
);
`

export function openDatabase(
  databasePath: string,
  options: OpenDatabaseOptions = {},
): DatabaseSync {
  if (databasePath !== ':memory:') {
    mkdirSync(path.dirname(databasePath), { recursive: true })
  }
  const db = new DatabaseSync(databasePath)
  db.exec('PRAGMA foreign_keys = ON;')
  if (databasePath !== ':memory:') {
    db.exec('PRAGMA journal_mode = WAL;')
  }
  db.exec(SCHEMA)
  seedDatabase(db, options)
  return db
}

function seedDatabase(db: DatabaseSync, options: OpenDatabaseOptions): void {
  const hasher = new ScryptPasswordHasher()
  const now = new Date().toISOString()

  for (const role of ['admin', 'operator'] as const) {
    const existing = db
      .prepare('SELECT id FROM users WHERE role = ?')
      .get(role) as { id: number } | undefined
    if (existing) continue
    const password =
      options.seedPasswords?.[role] ??
      process.env[role === 'admin' ? 'SEED_ADMIN_PASSWORD' : 'SEED_OPERATOR_PASSWORD'] ??
      DEFAULT_SEED_PASSWORDS[role]
    db.prepare(
      'INSERT INTO users (role, password_hash, created_at) VALUES (?, ?, ?)',
    ).run(role, hasher.hash(password), now)
  }

  for (let index = 0; index < 3; index += 1) {
    db.prepare('INSERT OR IGNORE INTO courts (id, name) VALUES (?, ?)').run(
      index,
      `Cancha ${index + 1}`,
    )
  }
}
