// Idempotent schema: running it again changes nothing. The app applies it once per server
// instance before its first query, and `npm run db:migrate` applies it by hand.
export const SCHEMA_SQL = /* sql */ `
-- The live menu. One row per drink; retired drinks stay so their history isn't lost.
create table if not exists drinks (
  id            bigserial primary key,
  name          text not null,
  ingredients   text not null,             -- comma-separated, the format lib/spec.ts reads
  instructions  text not null,
  glassware     text not null default '',
  garnish       text not null default '',
  retired       boolean not null default false,
  version       integer not null default 1, -- goes up on every change; used to catch two people editing at once
  created_at    timestamptz not null default now(),
  updated_at    timestamptz not null default now(),
  updated_by    text not null
);

-- No two drinks with the same name, ignoring case.
create unique index if not exists drinks_name_key on drinks (lower(name));

-- Every version of every drink, so any edit can be looked at again or undone.
create table if not exists drink_versions (
  drink_id   bigint not null references drinks (id) on delete cascade,
  version    integer not null,
  action     text not null check (action in ('imported', 'created', 'edited', 'retired', 'returned', 'restored')),
  data       jsonb not null,                -- the drink as it was: name, ingredients, instructions, glassware, garnish
  retired    boolean not null,
  edited_by  text not null,
  edited_at  timestamptz not null default now(),
  primary key (drink_id, version)
);

-- Wrong PINs, so someone guessing gets locked out for a while.
create table if not exists login_attempts (
  ip            text not null,
  attempted_at  timestamptz not null default now()
);
create index if not exists login_attempts_ip_idx on login_attempts (ip, attempted_at);
`;
