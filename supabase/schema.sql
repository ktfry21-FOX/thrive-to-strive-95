-- Thrive To Strive 95 — Supabase schema
-- Cloud-only storage for the Building 1195 tracker.
-- Only signed-in master users (table tts95_masters) can read or write. The public
-- anon role has no access to tracker data. Run this whole file in the Supabase SQL Editor.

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

-- Master users: every email in this list can open the tracker. The owner email is
-- protected: it cannot be removed, and every other row can only be added or removed
-- by a signed-in master user.
create table if not exists public.tts95_masters (
  email text primary key check (email = lower(email) and email ~ '^[^@\s]+@[^@\s]+\.[^@\s]+$'),
  role text not null default 'master' check (role in ('owner', 'master')),
  created_at timestamptz not null default now()
);

insert into public.tts95_masters (email, role)
values ('ktfry21@gmail.com', 'owner')
on conflict (email) do update set role = 'owner';

alter table public.tts95_state enable row level security;
alter table public.tts95_snapshots enable row level security;
alter table public.tts95_masters enable row level security;

-- Lock the tables down: no anonymous access at all.
revoke all on table public.tts95_state from anon;
revoke all on table public.tts95_snapshots from anon;
revoke all on table public.tts95_masters from anon;
revoke all on table public.tts95_state from public;
revoke all on table public.tts95_snapshots from public;
revoke all on table public.tts95_masters from public;
grant select, insert, update on table public.tts95_state to authenticated;
grant select, insert on table public.tts95_snapshots to authenticated;
grant select, insert, delete on table public.tts95_masters to authenticated;
grant usage, select on sequence public.tts95_snapshots_id_seq to authenticated;

-- True when the signed-in JWT email is on the master list. SECURITY DEFINER so the
-- policies can read tts95_masters without depending on its own RLS policies.
create or replace function public.tts95_is_master()
returns boolean
language sql
stable
security definer
set search_path = public
as $$
  select exists (
    select 1 from public.tts95_masters m
    where m.email = lower(coalesce(auth.jwt() ->> 'email', ''))
  );
$$;
revoke all on function public.tts95_is_master() from public;
revoke all on function public.tts95_is_master() from anon;
grant execute on function public.tts95_is_master() to authenticated;

-- Master list policies. Any signed-in account can read only its own row (so the app
-- can tell a master from a removed account); master users read the full list.
drop policy if exists "masters read master list" on public.tts95_masters;
drop policy if exists "masters add masters" on public.tts95_masters;
drop policy if exists "masters remove masters" on public.tts95_masters;

create policy "masters read master list" on public.tts95_masters
  for select to authenticated using (public.tts95_is_master() or email = lower(auth.jwt() ->> 'email'));
create policy "masters add masters" on public.tts95_masters
  for insert to authenticated with check (public.tts95_is_master() and role = 'master');
create policy "masters remove masters" on public.tts95_masters
  for delete to authenticated using (public.tts95_is_master() and role <> 'owner' and email <> lower(auth.jwt() ->> 'email'));

-- Tracker state and snapshots: master users only.
drop policy if exists "master reads state" on public.tts95_state;
drop policy if exists "master inserts state" on public.tts95_state;
drop policy if exists "master updates state" on public.tts95_state;
drop policy if exists "master reads snapshots" on public.tts95_snapshots;
drop policy if exists "master inserts snapshots" on public.tts95_snapshots;

create policy "master reads state" on public.tts95_state
  for select to authenticated using (public.tts95_is_master());
create policy "master inserts state" on public.tts95_state
  for insert to authenticated with check (public.tts95_is_master());
create policy "master updates state" on public.tts95_state
  for update to authenticated using (public.tts95_is_master()) with check (public.tts95_is_master());
create policy "master reads snapshots" on public.tts95_snapshots
  for select to authenticated using (public.tts95_is_master());
create policy "master inserts snapshots" on public.tts95_snapshots
  for insert to authenticated with check (public.tts95_is_master());

-- QR submissions: anyone with the submit link can SEND a win (insert only).
-- Anonymous visitors cannot read, change, or delete rows. Only master users
-- can read submissions and mark them as handled. Column-level grants stop the
-- public from setting the date, id, or status.
create table if not exists public.tts95_submissions (
  id bigint generated always as identity primary key,
  created_at timestamptz not null default now(),
  name text not null,
  shift smallint not null default 1,
  category_id text not null,
  qty integer not null,
  note text not null default '',
  status text not null default 'new'
);

alter table public.tts95_submissions enable row level security;
revoke all on table public.tts95_submissions from anon;
revoke all on table public.tts95_submissions from public;
grant insert (name, shift, category_id, qty, note) on table public.tts95_submissions to anon;
grant select, update on table public.tts95_submissions to authenticated;
grant usage, select on sequence public.tts95_submissions_id_seq to authenticated;

drop policy if exists "public sends wins" on public.tts95_submissions;
drop policy if exists "master reads submissions" on public.tts95_submissions;
drop policy if exists "master updates submissions" on public.tts95_submissions;

create policy "public sends wins" on public.tts95_submissions
  for insert to anon with check (
    status = 'new'
    and char_length(name) <= 60
    and char_length(btrim(name)) between 1 and 60
    and shift between 1 and 4
    and category_id in ('ot', 'ftw', 'mos', 'moc', 'rzc', 'ctp')
    and qty between 1 and 100000
    and char_length(coalesce(note, '')) <= 240
  );
create policy "master reads submissions" on public.tts95_submissions
  for select to authenticated using (public.tts95_is_master());
create policy "master updates submissions" on public.tts95_submissions
  for update to authenticated using (public.tts95_is_master()) with check (public.tts95_is_master());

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
