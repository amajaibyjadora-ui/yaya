-- ─────────────────────────────────────────────────────────────
-- Jaiyana'Adore's Royal Invitation — RSVP table
--
-- Run this once in your Supabase project:
--   Supabase Dashboard → SQL Editor → New query → paste → Run.
--
-- The app reads/writes this table ONLY from the server (Route
-- Handlers) using the service-role key, so Row Level Security is
-- enabled with no public policies: the anon/public key cannot touch
-- the table directly. The service role bypasses RLS by design.
-- ─────────────────────────────────────────────────────────────

create extension if not exists "pgcrypto";

create table if not exists public.rsvps (
  id         uuid primary key default gen_random_uuid(),
  name       text not null,
  status     text not null default 'yes' check (status in ('yes', 'maybe', 'no')),
  adults     integer not null default 0,
  kids       integer not null default 0,
  kid_names  text not null default '',
  note       text not null default '',
  created_at timestamptz not null default now()
);

create index if not exists rsvps_created_at_idx on public.rsvps (created_at);

-- Lock the table down. Only the server (service role) may access it.
alter table public.rsvps enable row level security;

-- No policies are created on purpose. If you ever want the browser to
-- talk to Supabase directly with the anon key, add explicit policies here.
