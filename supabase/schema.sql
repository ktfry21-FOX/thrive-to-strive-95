-- Thrive To Strive 95 — Supabase schema
-- Cloud-only storage for the Building 1195 tracker.
-- Only signed-in users (the master account) can read or write. The public anon
-- role has no access. Run this whole file in the Supabase SQL Editor.

create table if not exists public.tts95_state (
  id text primary key,
  data jsonb not null,
  updated_at timestamptz not null default now()
);

create table if not exists public.tts95_snapshots (
  id bigint generated always as identity primary key,
  label text,
  data jsonb not null,
  created_at timestamptz not null default now()
);

alter table public.tts95_state enable row level security;
alter table public.tts95_snapshots enable row level security;

-- Lock the tables down: no anonymous access at all.
revoke all on table public.tts95_state from anon;
revoke all on table public.tts95_snapshots from anon;
revoke all on table public.tts95_state from public;
revoke all on table public.tts95_snapshots from public;
grant select, insert, update on table public.tts95_state to authenticated;
grant select, insert on table public.tts95_snapshots to authenticated;
grant usage, select on sequence public.tts95_snapshots_id_seq to authenticated;

-- Master-only policies: the signed-in JWT email must match the master email.
-- Keep this email in sync with masterEmail in assets/js/config.js.
drop policy if exists "master reads state" on public.tts95_state;
drop policy if exists "master inserts state" on public.tts95_state;
drop policy if exists "master updates state" on public.tts95_state;
drop policy if exists "master reads snapshots" on public.tts95_snapshots;
drop policy if exists "master inserts snapshots" on public.tts95_snapshots;

create policy "master reads state" on public.tts95_state
  for select to authenticated using ((auth.jwt() ->> 'email') = 'ktfry21@gmail.com');
create policy "master inserts state" on public.tts95_state
  for insert to authenticated with check ((auth.jwt() ->> 'email') = 'ktfry21@gmail.com');
create policy "master updates state" on public.tts95_state
  for update to authenticated using ((auth.jwt() ->> 'email') = 'ktfry21@gmail.com') with check ((auth.jwt() ->> 'email') = 'ktfry21@gmail.com');
create policy "master reads snapshots" on public.tts95_snapshots
  for select to authenticated using ((auth.jwt() ->> 'email') = 'ktfry21@gmail.com');
create policy "master inserts snapshots" on public.tts95_snapshots
  for insert to authenticated with check ((auth.jwt() ->> 'email') = 'ktfry21@gmail.com');

-- Seed the empty Building 1195 workspace (no names, no wins).
insert into public.tts95_state (id, data)
values ('building-1195', '{"schemaVersion":3,"employees":[],"wins":[],"activity":[]}'::jsonb)
on conflict (id) do nothing;

-- Keep updated_at fresh on every write.
create or replace function public.tts95_touch_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end;
$$;

drop trigger if exists tts95_state_touch on public.tts95_state;
create trigger tts95_state_touch
  before update on public.tts95_state
  for each row execute function public.tts95_touch_updated_at();
