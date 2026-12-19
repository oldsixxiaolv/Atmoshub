create table if not exists sessions (
  token_hash text primary key,
  member_id integer not null references members(id),
  created_at timestamptz not null default now(),
  expires_at timestamptz not null
);

create table if not exists oauth_states (
  state text primary key,
  provider text not null,
  created_at timestamptz not null default now()
);

create index if not exists sessions_member_idx on sessions (member_id);
