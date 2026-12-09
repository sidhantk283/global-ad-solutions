-- Global Ad Solutions: hoarding inventory, CRM, bookings, pitch proposals.
-- Run once in the Supabase SQL editor (or `supabase db push`).

create extension if not exists btree_gist;

-- ---------------------------------------------------------------------------
-- Enums
-- ---------------------------------------------------------------------------
create type public.staff_role as enum ('admin', 'sales', 'viewer');
create type public.hoarding_status as enum ('available', 'booked', 'temporarily_unavailable', 'under_maintenance');
create type public.enquiry_status as enum ('new', 'in_discussion', 'pitched', 'won', 'lost', 'closed');
create type public.booking_status as enum ('confirmed', 'completed', 'cancelled');
create type public.proposal_status as enum ('draft', 'sent', 'accepted', 'rejected');
create type public.client_tag as enum ('agency', 'direct', 'retainer', 'government', 'prospect');

-- ---------------------------------------------------------------------------
-- Shared helpers
-- ---------------------------------------------------------------------------
create or replace function public.set_updated_at()
returns trigger language plpgsql as $$
begin
  new.updated_at = now();
  return new;
end $$;

create sequence public.hoarding_code_seq;
create sequence public.enquiry_code_seq;
create sequence public.booking_code_seq;
create sequence public.proposal_code_seq;

-- ---------------------------------------------------------------------------
-- Staff profiles (one per auth user). role = null means "no dashboard access".
-- ---------------------------------------------------------------------------
create table public.profiles (
  id uuid primary key references auth.users (id) on delete cascade,
  email text,
  full_name text,
  role public.staff_role,
  created_at timestamptz not null default now()
);

create or replace function public.handle_new_user()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  insert into public.profiles (id, email, full_name)
  values (new.id, new.email, coalesce(new.raw_user_meta_data ->> 'full_name', ''))
  on conflict (id) do nothing;
  return new;
end $$;

create trigger on_auth_user_created
  after insert on auth.users
  for each row execute function public.handle_new_user();

create or replace function public.auth_staff_role()
returns public.staff_role language sql stable security definer set search_path = public as $$
  select role from public.profiles where id = auth.uid()
$$;

create or replace function public.is_staff()
returns boolean language sql stable as $$
  select public.auth_staff_role() is not null
$$;

create or replace function public.can_edit()
returns boolean language sql stable as $$
  select coalesce(public.auth_staff_role() in ('admin', 'sales'), false)
$$;

create or replace function public.is_admin()
returns boolean language sql stable as $$
  select coalesce(public.auth_staff_role() = 'admin', false)
$$;

-- ---------------------------------------------------------------------------
-- App settings (single row, id = 1)
-- ---------------------------------------------------------------------------
create table public.app_settings (
  id smallint primary key default 1 check (id = 1),
  company_name text not null default 'Global Ad Solutions',
  tagline text not null default 'Premium outdoor advertising across Goa',
  phone text not null default '',
  email text not null default '',
  address text not null default 'Goa, India',
  whatsapp_number text not null default '',
  hero_image_url text,
  default_gst_percent numeric(5,2) not null default 18,
  global_discount_percent numeric(5,2) not null default 0,
  proposal_terms text not null default
    'Prices are per month and exclusive of GST unless stated. Printing and mounting charged separately. Availability is subject to confirmation at the time of booking. A booking is confirmed only after written approval and advance payment.',
  proposal_footer text not null default 'Global Ad Solutions · Outdoor Advertising · Goa, India',
  updated_at timestamptz not null default now()
);

insert into public.app_settings (id) values (1) on conflict do nothing;

create trigger app_settings_updated_at before update on public.app_settings
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Hoardings
-- ---------------------------------------------------------------------------
create table public.hoardings (
  id uuid primary key default gen_random_uuid(),
  code text not null unique,
  name text not null,
  description text not null default '',
  city text not null default 'Goa',
  district text not null default '',
  area text not null default '',
  road text not null default '',
  address text not null default '',
  landmarks text not null default '',
  visibility_notes text not null default '',
  lat double precision,
  lng double precision,
  maps_url text,
  width_ft numeric(8,2) not null check (width_ft > 0),
  height_ft numeric(8,2) not null check (height_ft > 0),
  area_sqft numeric(10,2) generated always as (width_ft * height_ft) stored,
  illumination text not null default 'Non-lit',
  facing text not null default '',
  monthly_price numeric(12,2) not null check (monthly_price >= 0),
  gst_percent numeric(5,2),
  discount_percent numeric(5,2) check (discount_percent between 0 and 100),
  campaign_price numeric(12,2) check (campaign_price >= 0),
  status public.hoarding_status not null default 'available',
  is_featured boolean not null default false,
  is_published boolean not null default true,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((lat is null) = (lng is null))
);

create index hoardings_status_idx on public.hoardings (status);
create index hoardings_district_idx on public.hoardings (district);

create or replace function public.hoarding_default_code()
returns trigger language plpgsql as $$
begin
  if new.code is null or btrim(new.code) = '' then
    new.code := 'GAS-' || lpad(nextval('public.hoarding_code_seq')::text, 3, '0');
  end if;
  new.code := upper(btrim(new.code));
  return new;
end $$;

create trigger hoardings_code before insert on public.hoardings
  for each row execute function public.hoarding_default_code();
create trigger hoardings_updated_at before update on public.hoardings
  for each row execute function public.set_updated_at();

create table public.hoarding_photos (
  id uuid primary key default gen_random_uuid(),
  hoarding_id uuid not null references public.hoardings (id) on delete cascade,
  storage_path text not null,
  url text not null,
  caption text not null default '',
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create index hoarding_photos_hoarding_idx on public.hoarding_photos (hoarding_id, sort_order);

-- ---------------------------------------------------------------------------
-- Clients (CRM)
-- ---------------------------------------------------------------------------
create table public.clients (
  id uuid primary key default gen_random_uuid(),
  company text not null,
  brand text not null default '',
  contact_name text not null default '',
  phone text not null default '',
  email text not null default '',
  gstin text not null default '',
  address text not null default '',
  notes text not null default '',
  tags public.client_tag[] not null default '{}',
  extra_contacts jsonb not null default '[]'::jsonb,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index clients_company_idx on public.clients (lower(company));

create trigger clients_updated_at before update on public.clients
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Enquiries
-- ---------------------------------------------------------------------------
create table public.enquiries (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default
    'ENQ-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.enquiry_code_seq')::text, 5, '0'),
  client_id uuid references public.clients (id) on delete set null,
  company text not null,
  contact_name text not null,
  phone text not null,
  email text not null,
  start_date date,
  end_date date,
  budget numeric(14,2),
  requirements text not null default '',
  status public.enquiry_status not null default 'new',
  admin_notes text not null default '',
  source text not null default 'website',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date is null or start_date is null or end_date >= start_date)
);

create index enquiries_status_idx on public.enquiries (status, created_at desc);

create trigger enquiries_updated_at before update on public.enquiries
  for each row execute function public.set_updated_at();

create table public.enquiry_hoardings (
  enquiry_id uuid not null references public.enquiries (id) on delete cascade,
  hoarding_id uuid not null references public.hoardings (id) on delete cascade,
  monthly_rate numeric(12,2) not null,
  primary key (enquiry_id, hoarding_id)
);

-- ---------------------------------------------------------------------------
-- Bookings (+ per-hoarding date ranges with double-booking guard)
-- ---------------------------------------------------------------------------
create table public.bookings (
  id uuid primary key default gen_random_uuid(),
  code text not null unique default
    'BKG-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.booking_code_seq')::text, 5, '0'),
  client_id uuid not null references public.clients (id) on delete restrict,
  enquiry_id uuid references public.enquiries (id) on delete set null,
  proposal_id uuid,
  status public.booking_status not null default 'confirmed',
  notes text not null default '',
  total_amount numeric(14,2) not null default 0,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create trigger bookings_updated_at before update on public.bookings
  for each row execute function public.set_updated_at();

create table public.booking_hoardings (
  id uuid primary key default gen_random_uuid(),
  booking_id uuid not null references public.bookings (id) on delete cascade,
  hoarding_id uuid not null references public.hoardings (id) on delete restrict,
  start_date date not null,
  end_date date not null,
  monthly_rate numeric(12,2) not null,
  is_active boolean not null default true,
  check (end_date >= start_date),
  constraint booking_hoardings_no_overlap exclude using gist (
    hoarding_id with =,
    daterange(start_date, end_date, '[]') with &&
  ) where (is_active)
);

create index booking_hoardings_hoarding_idx on public.booking_hoardings (hoarding_id, start_date);

-- ---------------------------------------------------------------------------
-- Pitch proposals
-- ---------------------------------------------------------------------------
create table public.pitch_proposals (
  id uuid primary key default gen_random_uuid(),
  code text not null default
    'PRP-' || to_char(now(), 'YYYY') || '-' || lpad(nextval('public.proposal_code_seq')::text, 5, '0'),
  version int not null default 1,
  parent_id uuid references public.pitch_proposals (id) on delete set null,
  client_id uuid not null references public.clients (id) on delete cascade,
  enquiry_id uuid references public.enquiries (id) on delete set null,
  title text not null,
  brief text not null default '',
  notes text not null default '',
  start_date date not null,
  end_date date not null,
  status public.proposal_status not null default 'draft',
  sent_at timestamptz,
  created_by uuid references auth.users (id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (end_date >= start_date),
  unique (code, version)
);

alter table public.bookings
  add constraint bookings_proposal_fk foreign key (proposal_id) references public.pitch_proposals (id) on delete set null;

create trigger pitch_proposals_updated_at before update on public.pitch_proposals
  for each row execute function public.set_updated_at();

create table public.proposal_items (
  proposal_id uuid not null references public.pitch_proposals (id) on delete cascade,
  hoarding_id uuid not null references public.hoardings (id) on delete cascade,
  monthly_rate numeric(12,2) not null,
  note text not null default '',
  sort_order int not null default 0,
  primary key (proposal_id, hoarding_id)
);

-- ---------------------------------------------------------------------------
-- Availability helpers
-- ---------------------------------------------------------------------------

-- Public: booked date windows for one hoarding (no client data exposed).
create or replace function public.hoarding_booked_windows(p_hoarding_id uuid)
returns table (start_date date, end_date date)
language sql stable security definer set search_path = public as $$
  select bh.start_date, bh.end_date
  from public.booking_hoardings bh
  join public.hoardings h on h.id = bh.hoarding_id and h.is_published
  where bh.hoarding_id = p_hoarding_id
    and bh.is_active
    and bh.end_date >= current_date
  order by bh.start_date
$$;

-- Sync available/booked status with today's bookings. Manual statuses
-- (temporarily_unavailable, under_maintenance) are never overwritten.
-- Internal: no auth check, not callable by API roles. Used by pg_cron (see README).
create or replace function public.sync_hoarding_statuses()
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.hoardings h
  set status = case
    when exists (
      select 1 from public.booking_hoardings bh
      where bh.hoarding_id = h.id and bh.is_active
        and current_date between bh.start_date and bh.end_date
    ) then 'booked'::public.hoarding_status
    else 'available'::public.hoarding_status
  end
  where h.status in ('available', 'booked');
end $$;

revoke execute on function public.sync_hoarding_statuses() from public, anon, authenticated;

create or replace function public.refresh_hoarding_statuses()
returns void language plpgsql security definer set search_path = public as $$
begin
  if not public.can_edit() then
    raise exception 'not authorised';
  end if;
  perform public.sync_hoarding_statuses();
end $$;

-- ---------------------------------------------------------------------------
-- Public enquiry submission (anon-safe; never creates a booking)
-- ---------------------------------------------------------------------------
create or replace function public.submit_enquiry(
  p_company text,
  p_contact_name text,
  p_phone text,
  p_email text,
  p_start_date date,
  p_end_date date,
  p_budget numeric,
  p_requirements text,
  p_hoarding_ids uuid[]
) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_code text;
  v_settings public.app_settings;
begin
  if coalesce(btrim(p_company), '') = '' or coalesce(btrim(p_contact_name), '') = ''
     or coalesce(btrim(p_phone), '') = '' or coalesce(btrim(p_email), '') = '' then
    raise exception 'missing required fields';
  end if;
  if p_hoarding_ids is null or array_length(p_hoarding_ids, 1) is null then
    raise exception 'select at least one hoarding';
  end if;
  if array_length(p_hoarding_ids, 1) > 50 then
    raise exception 'too many hoardings';
  end if;

  select * into v_settings from public.app_settings where id = 1;

  insert into public.enquiries (company, contact_name, phone, email, start_date, end_date, budget, requirements)
  values (left(btrim(p_company), 200), left(btrim(p_contact_name), 200), left(btrim(p_phone), 30),
          left(btrim(p_email), 200), p_start_date, p_end_date, p_budget, left(coalesce(p_requirements, ''), 4000))
  returning id, code into v_id, v_code;

  insert into public.enquiry_hoardings (enquiry_id, hoarding_id, monthly_rate)
  select v_id, h.id,
    coalesce(h.campaign_price,
      round(h.monthly_price * (1 - coalesce(h.discount_percent, v_settings.global_discount_percent, 0) / 100), 2))
  from public.hoardings h
  where h.id = any (p_hoarding_ids) and h.is_published;

  if not found then
    raise exception 'no valid hoardings selected';
  end if;

  return v_code;
end $$;

grant execute on function public.submit_enquiry(text, text, text, text, date, date, numeric, text, uuid[]) to anon, authenticated;
grant execute on function public.hoarding_booked_windows(uuid) to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Booking creation (atomic; overlap guarded by exclusion constraint)
-- p_items: [{ "hoarding_id": uuid, "start_date": date, "end_date": date, "monthly_rate": number }]
-- ---------------------------------------------------------------------------
create or replace function public.create_booking(
  p_client_id uuid,
  p_enquiry_id uuid,
  p_proposal_id uuid,
  p_notes text,
  p_items jsonb
) returns uuid
language plpgsql security invoker set search_path = public as $$
declare
  v_booking_id uuid;
  v_total numeric := 0;
begin
  if not public.can_edit() then
    raise exception 'not authorised';
  end if;
  if jsonb_typeof(p_items) is distinct from 'array' or jsonb_array_length(coalesce(p_items, '[]'::jsonb)) = 0 then
    raise exception 'booking needs at least one hoarding';
  end if;

  insert into public.bookings (client_id, enquiry_id, proposal_id, notes, created_by)
  values (p_client_id, p_enquiry_id, p_proposal_id, coalesce(p_notes, ''), auth.uid())
  returning id into v_booking_id;

  insert into public.booking_hoardings (booking_id, hoarding_id, start_date, end_date, monthly_rate)
  select v_booking_id, (i ->> 'hoarding_id')::uuid, (i ->> 'start_date')::date,
         (i ->> 'end_date')::date, (i ->> 'monthly_rate')::numeric
  from jsonb_array_elements(p_items) i;

  select coalesce(sum(round(monthly_rate * ((end_date - start_date + 1)::numeric / 30), 2)), 0)
  into v_total from public.booking_hoardings where booking_id = v_booking_id;

  update public.bookings set total_amount = v_total where id = v_booking_id;

  if p_enquiry_id is not null then
    update public.enquiries set status = 'won', client_id = coalesce(client_id, p_client_id)
    where id = p_enquiry_id;
  end if;
  if p_proposal_id is not null then
    update public.pitch_proposals set status = 'accepted' where id = p_proposal_id;
  end if;

  perform public.refresh_hoarding_statuses();
  return v_booking_id;
end $$;

-- ---------------------------------------------------------------------------
-- Row level security
-- ---------------------------------------------------------------------------
alter table public.profiles enable row level security;
alter table public.app_settings enable row level security;
alter table public.hoardings enable row level security;
alter table public.hoarding_photos enable row level security;
alter table public.clients enable row level security;
alter table public.enquiries enable row level security;
alter table public.enquiry_hoardings enable row level security;
alter table public.bookings enable row level security;
alter table public.booking_hoardings enable row level security;
alter table public.pitch_proposals enable row level security;
alter table public.proposal_items enable row level security;

-- profiles
create policy "profiles: self or staff read" on public.profiles
  for select using (id = auth.uid() or public.is_staff());
create policy "profiles: admin update" on public.profiles
  for update using (public.is_admin()) with check (public.is_admin());

-- settings: public read (contact details, WhatsApp), admin write
create policy "settings: public read" on public.app_settings for select using (true);
create policy "settings: admin update" on public.app_settings
  for update using (public.is_admin()) with check (public.is_admin());

-- hoardings: public sees published, staff sees all; editors write; admin deletes
create policy "hoardings: public read" on public.hoardings
  for select using (is_published or public.is_staff());
create policy "hoardings: editor insert" on public.hoardings for insert with check (public.can_edit());
create policy "hoardings: editor update" on public.hoardings
  for update using (public.can_edit()) with check (public.can_edit());
create policy "hoardings: admin delete" on public.hoardings for delete using (public.is_admin());

create policy "photos: public read" on public.hoarding_photos for select using (
  public.is_staff() or exists (select 1 from public.hoardings h where h.id = hoarding_id and h.is_published)
);
create policy "photos: editor write" on public.hoarding_photos
  for all using (public.can_edit()) with check (public.can_edit());

-- CRM / sales data: staff read, editors write
create policy "clients: staff read" on public.clients for select using (public.is_staff());
create policy "clients: editor write" on public.clients
  for all using (public.can_edit()) with check (public.can_edit());

create policy "enquiries: staff read" on public.enquiries for select using (public.is_staff());
create policy "enquiries: editor write" on public.enquiries
  for all using (public.can_edit()) with check (public.can_edit());
create policy "enquiry_hoardings: staff read" on public.enquiry_hoardings for select using (public.is_staff());
create policy "enquiry_hoardings: editor write" on public.enquiry_hoardings
  for all using (public.can_edit()) with check (public.can_edit());

create policy "bookings: staff read" on public.bookings for select using (public.is_staff());
create policy "bookings: editor write" on public.bookings
  for all using (public.can_edit()) with check (public.can_edit());
create policy "booking_hoardings: staff read" on public.booking_hoardings for select using (public.is_staff());
create policy "booking_hoardings: editor write" on public.booking_hoardings
  for all using (public.can_edit()) with check (public.can_edit());

create policy "proposals: staff read" on public.pitch_proposals for select using (public.is_staff());
create policy "proposals: editor write" on public.pitch_proposals
  for all using (public.can_edit()) with check (public.can_edit());
create policy "proposal_items: staff read" on public.proposal_items for select using (public.is_staff());
create policy "proposal_items: editor write" on public.proposal_items
  for all using (public.can_edit()) with check (public.can_edit());

-- ---------------------------------------------------------------------------
-- Storage: public bucket for hoarding photos, editors manage objects
-- ---------------------------------------------------------------------------
insert into storage.buckets (id, name, public, file_size_limit, allowed_mime_types)
values ('hoarding-photos', 'hoarding-photos', true, 10485760, array['image/jpeg', 'image/png'])
on conflict (id) do nothing;

create policy "hoarding photos: public read" on storage.objects
  for select using (bucket_id = 'hoarding-photos');
create policy "hoarding photos: editor insert" on storage.objects
  for insert with check (bucket_id = 'hoarding-photos' and public.can_edit());
create policy "hoarding photos: editor update" on storage.objects
  for update using (bucket_id = 'hoarding-photos' and public.can_edit());
create policy "hoarding photos: editor delete" on storage.objects
  for delete using (bucket_id = 'hoarding-photos' and public.can_edit());


-- Hosted Supabase: table privileges for API roles (RLS still enforces row access).
grant usage on schema public to anon, authenticated;
grant select, insert, update, delete on all tables in schema public to anon, authenticated;
grant usage, select on all sequences in schema public to anon, authenticated;
grant execute on all functions in schema public to anon, authenticated;
revoke execute on function public.sync_hoarding_statuses() from public, anon, authenticated;

