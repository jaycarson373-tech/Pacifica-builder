-- Schema shared by PvP (apps/duel) and Wave Finance (apps/mm). Run once in the Supabase SQL editor (or `supabase db push`).
-- All access is server-side with the service-role key; RLS is on with no public policies,
-- so the anon key can read nothing.

-- ============ Duel ============

create table if not exists public.duel_players (
  address     text primary key,                    -- Pacifica account (Solana pubkey)
  handle      text not null,
  first_seen  timestamptz not null default now()
);

create table if not exists public.duels (
  id                       uuid primary key,
  invite_code              text not null unique,
  tier                     text not null check (tier in ('Minnow', 'Dolphin', 'Whale')),
  window_label             text not null check (window_label in ('24h', '3d', '7d')),
  status                   text not null default 'open' check (status in ('open', 'active', 'settled', 'void')),
  created_at               timestamptz not null default now(),
  starts_at                timestamptz,
  ends_at                  timestamptz,
  creator_address          text not null references public.duel_players(address),
  creator_handle           text not null,
  creator_ip_hash          text,                   -- salted sha256, only for same-network flags
  creator_start_equity     numeric,
  challenger_address       text,
  challenger_handle        text,
  challenger_ip_hash       text,
  challenger_start_equity  numeric,
  constraint no_self_duel check (challenger_address is null or challenger_address <> creator_address),
  constraint window_set check (status = 'open' or (starts_at is not null and ends_at is not null and challenger_address is not null))
);
create index if not exists duels_status_idx on public.duels (status, created_at desc);
create index if not exists duels_creator_idx on public.duels (creator_address);
create index if not exists duels_challenger_idx on public.duels (challenger_address);

create table if not exists public.duel_results (
  duel_id         uuid primary key references public.duels(id) on delete cascade,  -- one result per duel
  winner_address  text,
  outcome         text not null check (outcome in ('win', 'forfeit', 'draw', 'void')),
  result          jsonb not null,           -- both scores, flags, points
  settled_at      timestamptz not null default now()
);

-- Stakes are disabled. This table exists only so the stub interface has a home if counsel
-- ever approves a structure; no code writes to it.
create table if not exists public.duel_stake_audit (
  idempotency_key  text primary key,
  duel_id          uuid references public.duels(id),
  note             text,
  created_at       timestamptz not null default now()
);

-- ============ Wave Finance ============

create table if not exists public.fsvzo_signals (
  symbol      text not null,
  timeframe   text not null,
  signal      text not null check (signal in ('long', 'short', 'flat')),
  price       numeric,
  indicator   text not null default 'FSVZO',
  received_at timestamptz not null default now(),
  primary key (symbol, timeframe)
);

-- Written BEFORE any live order is sent (idempotency key = client_order_id).
create table if not exists public.order_audit (
  idempotency_key  text primary key,
  account          text not null,
  symbol           text not null,
  side             text not null check (side in ('bid', 'ask')),
  amount           text not null,
  price            text,
  builder_code     text not null,
  mode             text not null check (mode in ('dry_run', 'live')),
  status           text not null default 'pending' check (status in ('pending', 'sent', 'rejected', 'error')),
  response         jsonb,
  created_at       timestamptz not null default now(),
  updated_at       timestamptz not null default now()
);

-- Agent keys encrypted with AES-256-GCM (AGENT_KEY_ENCRYPTION_SECRET). Plaintext never stored or logged.
create table if not exists public.agent_keys (
  account        text primary key,
  agent_public   text not null,
  ciphertext     text not null,   -- base64(iv | tag | ciphertext)
  created_at     timestamptz not null default now()
);

alter table public.duel_players     enable row level security;
alter table public.duels            enable row level security;
alter table public.duel_results     enable row level security;
alter table public.duel_stake_audit enable row level security;
alter table public.fsvzo_signals    enable row level security;
alter table public.order_audit      enable row level security;
alter table public.agent_keys       enable row level security;
