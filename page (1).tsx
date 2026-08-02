-- ============================================================
-- Booking Ledger — Supabase schema
-- Run this once in the Supabase SQL editor (or via `supabase db push`).
-- ============================================================

create extension if not exists "pgcrypto";

-- ---------- Tables ----------

create table if not exists campaigns (
  id          uuid primary key default gen_random_uuid(),
  title       text not null default '',
  description text not null default '',
  open        boolean not null default false,
  created_at  timestamptz not null default now()
);

create table if not exists slots (
  id               uuid primary key default gen_random_uuid(),
  campaign_id      uuid not null references campaigns(id) on delete cascade,
  date             date not null,
  time             time not null,
  duration_minutes integer not null default 30,
  capacity         integer not null default 1 check (capacity > 0),
  created_at       timestamptz not null default now()
);

create table if not exists bookings (
  id         uuid primary key default gen_random_uuid(),
  slot_id    uuid not null references slots(id) on delete cascade,
  name       text not null,
  email      text not null,
  phone      text,
  company    text,
  reason     text,
  attended   boolean not null default false,
  booked_at  timestamptz not null default now()
);

create index if not exists idx_slots_campaign on slots(campaign_id);
create index if not exists idx_bookings_slot on bookings(slot_id);

-- ---------- Atomic overbooking guard ----------
-- Locks the slot row before counting, so two simultaneous booking
-- requests for the same slot are serialized instead of racing.
create or replace function check_slot_capacity()
returns trigger as $$
declare
  cap integer;
  cnt integer;
begin
  select capacity into cap from slots where id = new.slot_id for update;

  if cap is null then
    raise exception 'Slot does not exist';
  end if;

  select count(*) into cnt from bookings where slot_id = new.slot_id;

  if cnt >= cap then
    raise exception 'This slot is fully booked' using errcode = 'P0001';
  end if;

  return new;
end;
$$ language plpgsql security definer;

drop trigger if exists trg_check_slot_capacity on bookings;
create trigger trg_check_slot_capacity
  before insert on bookings
  for each row execute function check_slot_capacity();

-- ---------- Public read view (no personal data exposed) ----------
create or replace view public_slots as
select
  s.id,
  s.campaign_id,
  s.date,
  s.time,
  s.duration_minutes,
  s.capacity,
  (select count(*) from bookings b where b.slot_id = s.id)::int as booked_count
from slots s;

-- ---------- Row Level Security ----------
alter table campaigns enable row level security;
alter table slots enable row level security;
alter table bookings enable row level security;

-- Public (anon) can read campaigns and slots so the booking page works.
create policy "public read campaigns" on campaigns
  for select using (true);

create policy "public read slots" on slots
  for select using (true);

-- Public can create a booking (the trigger enforces capacity server-side).
create policy "public can book" on bookings
  for insert with check (true);

-- Only signed-in admins can read booking details, or write anything else.
create policy "admin full access campaigns" on campaigns
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "admin full access slots" on slots
  for all using (auth.role() = 'authenticated') with check (auth.role() = 'authenticated');

create policy "admin read bookings" on bookings
  for select using (auth.role() = 'authenticated');

create policy "admin update bookings" on bookings
  for update using (auth.role() = 'authenticated');

create policy "admin delete bookings" on bookings
  for delete using (auth.role() = 'authenticated');

-- public_slots view inherits the RLS of its underlying tables, and only
-- exposes non-personal columns, so it's safe for anon to select from.
grant select on public_slots to anon, authenticated;

-- ---------- Realtime ----------
-- Lets the public booking page refresh live when a booking is made.
do $$
begin
  alter publication supabase_realtime add table bookings;
exception when duplicate_object then
  null; -- already added
end $$;

-- ---------- Seed a starter campaign (edit or delete as you like) ----------
insert into campaigns (title, description, open)
values ('Book a meeting with us', 'Pick a time that works for you.', false)
on conflict do nothing;
