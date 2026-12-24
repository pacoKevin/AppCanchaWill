-- initial schema for Cancha Clara bookings and access control

create table users (
  id integer generated always as identity primary key,
  role text not null unique check (role in ('admin', 'operator')),
  password_hash text not null,
  created_at timestamptz not null
);

create table sessions (
  token_hash text primary key,
  user_id integer not null references users(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null
);

create table courts (
  id integer primary key,
  name text not null
);

create table series (
  id integer generated always as identity primary key,
  court_id integer not null references courts(id),
  client text not null,
  start_date text not null,
  start_time text not null,
  weeks integer not null,
  color_index integer,
  state text not null check (state in ('active', 'truncated', 'cancelled')),
  truncated_from text,
  created_by integer not null references users(id),
  created_at timestamptz not null
);

create table reservations (
  id integer generated always as identity primary key,
  date_key text not null,
  start_time text not null,
  end_time text not null,
  court_id integer not null references courts(id),
  client text not null,
  deposit_cents integer,
  note text not null default '',
  paid boolean not null default false,
  special boolean not null default false,
  series_id integer references series(id),
  status text not null default 'active' check (status in ('active', 'cancelled')),
  created_by integer not null references users(id),
  created_at timestamptz not null,
  updated_by integer references users(id),
  updated_at timestamptz not null
);

create index idx_reservations_date_key on reservations(date_key);
create index idx_reservations_series_id on reservations(series_id);
create unique index idx_reservations_active_slot
  on reservations(date_key, start_time, court_id)
  where status = 'active';

create table maintenance (
  court_id integer primary key references courts(id) on delete cascade,
  started_on text not null
);

create table access_codes (
  id integer generated always as identity primary key,
  user_id integer not null references users(id) on delete cascade,
  code text not null,
  used_at timestamptz,
  created_at timestamptz not null,
  unique (user_id, code)
);

create index idx_access_codes_user_id on access_codes(user_id);

create table password_resets (
  token_hash text primary key,
  user_id integer not null references users(id) on delete cascade,
  expires_at timestamptz not null,
  created_at timestamptz not null
);

-- The app connects as the backend database admin; closed Data API access for other roles.
alter table users enable row level security;
alter table sessions enable row level security;
alter table courts enable row level security;
alter table series enable row level security;
alter table reservations enable row level security;
alter table maintenance enable row level security;
alter table access_codes enable row level security;
alter table password_resets enable row level security;
