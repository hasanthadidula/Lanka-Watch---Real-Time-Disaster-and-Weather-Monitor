-- Sri Lanka Real-Time Disaster & Weather Monitoring Schema
-- Run in Supabase SQL Editor to provision tables, RLS policies, and Realtime publication.

create extension if not exists pgcrypto;

-- 1. Advisories table (Department of Meteorology, DMC, Irrigation Dept, NBRO)
create table if not exists public.advisories (
  id uuid primary key default gen_random_uuid(),
  source text not null check (source in ('meteo', 'dmc', 'irrigation', 'nbro')),
  external_key text unique,
  title text not null,
  severity text not null default 'advisory' check (
    severity in ('normal', 'advisory', 'watch', 'warning', 'severe')
  ),
  districts text[] not null default '{}',
  summary text,
  source_url text,
  published_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create index if not exists idx_advisories_published_at
  on public.advisories (published_at desc);

create index if not exists idx_advisories_source_severity
  on public.advisories (source, severity);

create index if not exists idx_advisories_districts_gin
  on public.advisories using gin (districts);

-- 2. River basin water level gauges table (Irrigation Department)
create table if not exists public.river_gauges (
  id uuid primary key default gen_random_uuid(),
  station_name text not null unique,
  river_basin text,
  district text,
  water_level_m numeric(6, 2),
  alert_status text not null default 'Normal' check (
    alert_status in ('Normal', 'Alert', 'Minor Flood', 'Major Flood')
  ),
  recorded_at timestamptz not null default now()
);

create unique index if not exists idx_river_gauges_station_name_unique
  on public.river_gauges (station_name);

create index if not exists idx_river_gauges_recorded_at
  on public.river_gauges (recorded_at desc);

create index if not exists idx_river_gauges_alert_status
  on public.river_gauges (alert_status);

-- 3. Enable Row Level Security with public read-only SELECT access
alter table public.advisories enable row level security;
alter table public.river_gauges enable row level security;

drop policy if exists "Public read access on advisories" on public.advisories;
create policy "Public read access on advisories"
  on public.advisories
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Public read access on river_gauges" on public.river_gauges;
create policy "Public read access on river_gauges"
  on public.river_gauges
  for select
  to anon, authenticated
  using (true);

-- 4. Enable Supabase Realtime publication for INSERT and UPDATE events
alter table public.advisories replica identity full;
alter table public.river_gauges replica identity full;

do $$
begin
  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'advisories'
  ) then
    alter publication supabase_realtime add table public.advisories;
  end if;

  if not exists (
    select 1
    from pg_publication_tables
    where pubname = 'supabase_realtime'
      and schemaname = 'public'
      and tablename = 'river_gauges'
  ) then
    alter publication supabase_realtime add table public.river_gauges;
  end if;
end $$;
