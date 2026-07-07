-- Run this in the Supabase SQL editor (Project > SQL Editor > New query)

create table roommates (
  id uuid primary key default gen_random_uuid(),
  name text not null unique,
  created_at timestamptz not null default now()
);

create table sessions (
  id uuid primary key default gen_random_uuid(),
  store_name text,
  purchase_date date,
  receipt_url text,
  tax numeric(10, 2) not null default 0,
  created_at timestamptz not null default now()
);

create table session_roommates (
  session_id uuid not null references sessions(id) on delete cascade,
  roommate_id uuid not null references roommates(id) on delete cascade,
  primary key (session_id, roommate_id)
);

create table items (
  id uuid primary key default gen_random_uuid(),
  session_id uuid not null references sessions(id) on delete cascade,
  name text not null,
  price numeric(10, 2) not null,
  quantity numeric(10, 2) not null default 1,
  created_at timestamptz not null default now()
);

-- Each item can be split across multiple roommates. share = fraction of the
-- item's total cost (price * quantity) this roommate owes. Shares for a
-- given item should sum to 1.
create table item_shares (
  id uuid primary key default gen_random_uuid(),
  item_id uuid not null references items(id) on delete cascade,
  roommate_id uuid not null references roommates(id) on delete cascade,
  share numeric(6, 4) not null default 1,
  unique (item_id, roommate_id)
);

create index items_session_id_idx on items(session_id);
create index item_shares_item_id_idx on item_shares(item_id);
create index item_shares_roommate_id_idx on item_shares(roommate_id);

-- Public storage bucket for receipt files (uploaded PDFs/images).
insert into storage.buckets (id, name, public)
values ('receipts', 'receipts', true)
on conflict (id) do nothing;

-- No auth is used by this app (open link), so allow public read/write
-- access to all tables and the storage bucket via the anon key.
alter table roommates enable row level security;
alter table sessions enable row level security;
alter table session_roommates enable row level security;
alter table items enable row level security;
alter table item_shares enable row level security;

create policy "public full access" on roommates for all using (true) with check (true);
create policy "public full access" on sessions for all using (true) with check (true);
create policy "public full access" on session_roommates for all using (true) with check (true);
create policy "public full access" on items for all using (true) with check (true);
create policy "public full access" on item_shares for all using (true) with check (true);

create policy "public read receipts" on storage.objects for select using (bucket_id = 'receipts');
create policy "public insert receipts" on storage.objects for insert with check (bucket_id = 'receipts');

-- Seed the household. Names must match src/lib/colors.ts for color-coding
-- (Joana/purple, Dars/green, Sam/blue, Andre/orange) to apply.
insert into roommates (name) values ('Joana'), ('Dars'), ('Sam'), ('Andre')
on conflict (name) do nothing;

-- Migration: if you already ran this file before the `tax` column existed,
-- run this instead of the whole script:
-- alter table sessions add column if not exists tax numeric(10, 2) not null default 0;
