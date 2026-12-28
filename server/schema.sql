-- Business data. The sign-in tables (user, session, account, ...) are created by the sign-in library before this runs.
create table if not exists workspace (
  id uuid primary key default gen_random_uuid(),
  name text not null,
  created_at timestamptz not null default now()
);
create table if not exists workspace_member (
  workspace_id uuid not null references workspace(id) on delete cascade,
  user_id text not null references "user"(id) on delete cascade,
  role text not null default 'owner' check (role in ('owner', 'admin', 'staff')),
  created_at timestamptz not null default now(),
  primary key (workspace_id, user_id),
  unique (user_id)
);
-- One document per dashboard area (bookings, customers, money, ...). version goes up by one on every save.
create table if not exists workspace_doc (
  workspace_id uuid not null references workspace(id) on delete cascade,
  key text not null,
  data json, -- json, not jsonb: keeps the order lists were saved in
  version integer not null default 1,
  updated_at timestamptz not null default now(),
  updated_by text references "user"(id) on delete set null,
  primary key (workspace_id, key)
);
alter table workspace_doc alter column data type json;
