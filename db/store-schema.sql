-- PULSE Mart storefront + persistent Resilience Lab history.
-- Applied to the project via `supabase db push` / MCP migration
-- `pulse_mart_and_lab_history`. This file documents what exists in the
-- database so the repo stays self-describing.

create table if not exists public.store_pages (
  id uuid primary key default gen_random_uuid(),
  slug text unique not null,
  product_id text references public.products(id),
  name text not null,
  brand text,
  description text,
  price numeric not null check (price >= 0),
  mrp numeric,
  currency text not null default 'INR',
  availability text not null default 'in_stock',
  image_url text,
  rating numeric,
  reviews int,
  -- Operator edits from the Resilience Lab, folded over the pristine template
  -- at render time. Restoring the store resets this column to '[]'.
  edits jsonb not null default '[]'::jsonb,
  revision int not null default 1,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists store_pages_product_idx on public.store_pages (product_id);

-- Resilience Lab runs persisted server-side: refresh/restart never loses a run.
create table if not exists public.lab_sessions (
  id text primary key,
  kind text not null default 'STORE',            -- STORE | RETAILER
  slug text,                                     -- store product slug when kind=STORE
  status text not null,
  payload jsonb not null default '{}'::jsonb,    -- full session state
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists lab_sessions_created_idx on public.lab_sessions (created_at desc);

-- Append-only event log streamed to the lab terminal.
create table if not exists public.lab_events (
  id bigint generated always as identity primary key,
  session_id text not null references public.lab_sessions(id) on delete cascade,
  ts timestamptz not null default now(),
  level text not null,                           -- info | success | warn | error | heal
  phase text not null,
  message text not null
);

create index if not exists lab_events_session_idx on public.lab_events (session_id, id);

alter table public.store_pages enable row level security;
alter table public.lab_sessions enable row level security;
alter table public.lab_events enable row level security;

-- NOTE: RLS is intentionally left without policies — these tables are written
-- and read only by server code using the service-role key, which bypasses RLS.
-- No anon/authenticated role can touch them.
