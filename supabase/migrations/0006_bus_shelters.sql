-- Stage 3: bus shelter inventory (GAS-BS-001) with advertising panels, packages, photos and enquiries.

-- ---------------------------------------------------------------------------
-- Shelters
-- ---------------------------------------------------------------------------
create table if not exists public.bus_shelters (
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
  route_info text not null default '',
  facing text not null default '',
  visibility_notes text not null default '',
  lat double precision,
  lng double precision,
  maps_url text,
  illumination text not null default 'Non-lit',
  lighting_timings text not null default '',
  other_charges numeric(12,2) check (other_charges >= 0),
  other_charges_note text not null default '',
  additional_notes text not null default '',
  permission_status text not null default 'not_recorded'
    check (permission_status in ('not_recorded', 'applied', 'approved', 'not_required')),
  permission_number text not null default '',
  permission_expiry date,
  permission_verified_at timestamptz,
  permission_verified_by uuid references auth.users (id) on delete set null,
  -- Shelter-wide switch; each panel carries its own availability.
  status public.hoarding_status not null default 'available'
    check (status in ('available', 'under_maintenance', 'inactive')),
  is_featured boolean not null default false,
  is_published boolean not null default true,
  archived_at timestamptz,
  previous_codes text[] not null default '{}',
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check ((lat is null) = (lng is null))
);

create index if not exists bus_shelters_district_idx on public.bus_shelters (district);
create index if not exists bus_shelters_permission_expiry_idx on public.bus_shelters (permission_expiry)
  where permission_expiry is not null;

-- ---------------------------------------------------------------------------
-- Panels (advertising faces) and packages (panels sold together)
-- ---------------------------------------------------------------------------
create table if not exists public.shelter_panels (
  id uuid primary key default gen_random_uuid(),
  shelter_id uuid not null references public.bus_shelters (id) on delete cascade,
  face text not null check (face in ('front', 'rear', 'left', 'right', 'other')),
  label text not null default '',
  width_ft numeric(8,2) not null check (width_ft > 0),
  height_ft numeric(8,2) not null check (height_ft > 0),
  area_sqft numeric(10,2) generated always as (width_ft * height_ft) stored,
  backlit boolean not null default false,
  monthly_price numeric(12,2) not null check (monthly_price >= 0),
  installation_charge numeric(12,2) check (installation_charge >= 0),
  printing_charge numeric(12,2) check (printing_charge >= 0),
  sold_individually boolean not null default true,
  status public.hoarding_status not null default 'available'
    check (status <> 'temporarily_unavailable'),
  sort_order int not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists shelter_panels_shelter_idx on public.shelter_panels (shelter_id, sort_order);

create table if not exists public.shelter_packages (
  id uuid primary key default gen_random_uuid(),
  shelter_id uuid not null references public.bus_shelters (id) on delete cascade,
  name text not null,
  kind text not null default 'multi_panel' check (kind in ('full_branding', 'multi_panel')),
  description text not null default '',
  monthly_price numeric(12,2) not null check (monthly_price >= 0),
  installation_charge numeric(12,2) check (installation_charge >= 0),
  printing_charge numeric(12,2) check (printing_charge >= 0),
  sort_order int not null default 0,
  archived_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create index if not exists shelter_packages_shelter_idx on public.shelter_packages (shelter_id, sort_order);

create table if not exists public.shelter_package_panels (
  package_id uuid not null references public.shelter_packages (id) on delete cascade,
  panel_id uuid not null references public.shelter_panels (id) on delete cascade,
  primary key (package_id, panel_id)
);

create or replace function public.shelter_package_panel_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if not exists (
    select 1 from public.shelter_packages k join public.shelter_panels p on p.shelter_id = k.shelter_id
    where k.id = new.package_id and p.id = new.panel_id
  ) then
    raise exception 'a package can only include panels from its own shelter';
  end if;
  return new;
end $$;

drop trigger if exists shelter_package_panels_guard on public.shelter_package_panels;
create trigger shelter_package_panels_guard before insert or update on public.shelter_package_panels
  for each row execute function public.shelter_package_panel_guard();

-- ---------------------------------------------------------------------------
-- Photos (front / side / back / panel close-up / night), optionally tied to a panel
-- ---------------------------------------------------------------------------
create table if not exists public.bus_shelter_photos (
  id uuid primary key default gen_random_uuid(),
  shelter_id uuid not null references public.bus_shelters (id) on delete cascade,
  panel_id uuid references public.shelter_panels (id) on delete set null,
  storage_path text not null,
  url text not null,
  caption text not null default '',
  view text not null default 'front' check (view in ('front', 'side', 'back', 'panel', 'night', 'other')),
  sort_order int not null default 0,
  created_at timestamptz not null default now()
);

create index if not exists bus_shelter_photos_shelter_idx on public.bus_shelter_photos (shelter_id, sort_order);

-- ---------------------------------------------------------------------------
-- Enquiry lines for shelter panels / packages (rates snapshotted at submission)
-- ---------------------------------------------------------------------------
create table if not exists public.enquiry_shelter_items (
  id uuid primary key default gen_random_uuid(),
  enquiry_id uuid not null references public.enquiries (id) on delete cascade,
  shelter_id uuid not null references public.bus_shelters (id),
  panel_id uuid references public.shelter_panels (id),
  package_id uuid references public.shelter_packages (id),
  label text not null default '',
  monthly_rate numeric(12,2) not null,
  one_time_charges numeric(12,2) not null default 0,
  check ((panel_id is null) <> (package_id is null))
);

create index if not exists enquiry_shelter_items_enquiry_idx on public.enquiry_shelter_items (enquiry_id);

-- ---------------------------------------------------------------------------
-- Triggers: IDs, code history, permission guard, updated_at
-- ---------------------------------------------------------------------------
create or replace function public.next_inventory_code(p_prefix text)
returns text language plpgsql security definer set search_path = public as $$
declare
  v_n int;
  v_code text;
begin
  loop
    insert into public.inventory_code_counters as c (prefix, last_value) values (p_prefix, 1)
    on conflict (prefix) do update set last_value = c.last_value + 1
    returning last_value into v_n;
    v_code := p_prefix || lpad(v_n::text, 3, '0');
    exit when not exists (
      select 1 from public.hoardings h where h.code = v_code or v_code = any (h.previous_codes)
    ) and not exists (
      select 1 from public.bus_shelters s where s.code = v_code or v_code = any (s.previous_codes)
    );
  end loop;
  return v_code;
end $$;

revoke execute on function public.next_inventory_code(text) from public, anon, authenticated;

create or replace function public.bus_shelter_default_code()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.code is null or btrim(new.code) = '' then
    new.code := public.next_inventory_code('GAS-BS-');
  end if;
  new.code := upper(btrim(new.code));
  return new;
end $$;

drop trigger if exists bus_shelters_code on public.bus_shelters;
create trigger bus_shelters_code before insert on public.bus_shelters
  for each row execute function public.bus_shelter_default_code();

drop trigger if exists bus_shelters_code_history on public.bus_shelters;
create trigger bus_shelters_code_history before update of code on public.bus_shelters
  for each row execute function public.hoarding_code_history();

drop trigger if exists bus_shelters_permission_guard on public.bus_shelters;
create trigger bus_shelters_permission_guard before insert or update on public.bus_shelters
  for each row execute function public.hoarding_permission_guard();

drop trigger if exists bus_shelters_updated_at on public.bus_shelters;
create trigger bus_shelters_updated_at before update on public.bus_shelters
  for each row execute function public.set_updated_at();
drop trigger if exists shelter_panels_updated_at on public.shelter_panels;
create trigger shelter_panels_updated_at before update on public.shelter_panels
  for each row execute function public.set_updated_at();
drop trigger if exists shelter_packages_updated_at on public.shelter_packages;
create trigger shelter_packages_updated_at before update on public.shelter_packages
  for each row execute function public.set_updated_at();

-- ---------------------------------------------------------------------------
-- Row level security: public sees published, non-archived shelters; editors write;
-- shelters, panels and packages are archived, never deleted.
-- ---------------------------------------------------------------------------
alter table public.bus_shelters enable row level security;
alter table public.shelter_panels enable row level security;
alter table public.shelter_packages enable row level security;
alter table public.shelter_package_panels enable row level security;
alter table public.bus_shelter_photos enable row level security;
alter table public.enquiry_shelter_items enable row level security;

create or replace function public.shelter_is_public(p_shelter_id uuid)
returns boolean language sql stable security definer set search_path = public as $$
  select exists (
    select 1 from public.bus_shelters s
    where s.id = p_shelter_id and s.is_published and s.archived_at is null
  )
$$;

grant execute on function public.shelter_is_public(uuid) to anon, authenticated;

drop policy if exists "bus_shelters: public read" on public.bus_shelters;
create policy "bus_shelters: public read" on public.bus_shelters
  for select using ((is_published and archived_at is null) or public.is_staff());
drop policy if exists "bus_shelters: editor insert" on public.bus_shelters;
create policy "bus_shelters: editor insert" on public.bus_shelters for insert with check (public.can_edit());
drop policy if exists "bus_shelters: editor update" on public.bus_shelters;
create policy "bus_shelters: editor update" on public.bus_shelters
  for update using (public.can_edit()) with check (public.can_edit());

drop policy if exists "shelter_panels: public read" on public.shelter_panels;
create policy "shelter_panels: public read" on public.shelter_panels
  for select using (public.is_staff() or (archived_at is null and public.shelter_is_public(shelter_id)));
drop policy if exists "shelter_panels: editor insert" on public.shelter_panels;
create policy "shelter_panels: editor insert" on public.shelter_panels for insert with check (public.can_edit());
drop policy if exists "shelter_panels: editor update" on public.shelter_panels;
create policy "shelter_panels: editor update" on public.shelter_panels
  for update using (public.can_edit()) with check (public.can_edit());

drop policy if exists "shelter_packages: public read" on public.shelter_packages;
create policy "shelter_packages: public read" on public.shelter_packages
  for select using (public.is_staff() or (archived_at is null and public.shelter_is_public(shelter_id)));
drop policy if exists "shelter_packages: editor insert" on public.shelter_packages;
create policy "shelter_packages: editor insert" on public.shelter_packages for insert with check (public.can_edit());
drop policy if exists "shelter_packages: editor update" on public.shelter_packages;
create policy "shelter_packages: editor update" on public.shelter_packages
  for update using (public.can_edit()) with check (public.can_edit());

drop policy if exists "shelter_package_panels: public read" on public.shelter_package_panels;
create policy "shelter_package_panels: public read" on public.shelter_package_panels for select using (
  public.is_staff() or exists (
    select 1 from public.shelter_packages k
    where k.id = package_id and k.archived_at is null and public.shelter_is_public(k.shelter_id)
  )
);
drop policy if exists "shelter_package_panels: editor write" on public.shelter_package_panels;
create policy "shelter_package_panels: editor write" on public.shelter_package_panels
  for all using (public.can_edit()) with check (public.can_edit());

drop policy if exists "bus_shelter_photos: public read" on public.bus_shelter_photos;
create policy "bus_shelter_photos: public read" on public.bus_shelter_photos
  for select using (public.is_staff() or public.shelter_is_public(shelter_id));
drop policy if exists "bus_shelter_photos: editor write" on public.bus_shelter_photos;
create policy "bus_shelter_photos: editor write" on public.bus_shelter_photos
  for all using (public.can_edit()) with check (public.can_edit());

drop policy if exists "enquiry_shelter_items: staff read" on public.enquiry_shelter_items;
create policy "enquiry_shelter_items: staff read" on public.enquiry_shelter_items
  for select using (public.is_staff());
drop policy if exists "enquiry_shelter_items: editor write" on public.enquiry_shelter_items;
create policy "enquiry_shelter_items: editor write" on public.enquiry_shelter_items
  for all using (public.can_edit()) with check (public.can_edit());

grant select, insert, update, delete on
  public.bus_shelters, public.shelter_panels, public.shelter_packages, public.shelter_package_panels,
  public.bus_shelter_photos, public.enquiry_shelter_items
to anon, authenticated;

-- ---------------------------------------------------------------------------
-- Public enquiries can now include shelter panels and packages
-- ---------------------------------------------------------------------------
drop function if exists public.submit_enquiry(text, text, text, text, date, date, numeric, text, uuid[]);

create or replace function public.submit_enquiry(
  p_company text,
  p_contact_name text,
  p_phone text,
  p_email text,
  p_start_date date,
  p_end_date date,
  p_budget numeric,
  p_requirements text,
  p_hoarding_ids uuid[],
  p_panel_ids uuid[] default null,
  p_package_ids uuid[] default null
) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_code text;
  v_settings public.app_settings;
  v_requested int := coalesce(array_length(p_hoarding_ids, 1), 0)
                   + coalesce(array_length(p_panel_ids, 1), 0)
                   + coalesce(array_length(p_package_ids, 1), 0);
  v_lines int := 0;
  v_n int;
begin
  if coalesce(btrim(p_company), '') = '' or coalesce(btrim(p_contact_name), '') = ''
     or coalesce(btrim(p_phone), '') = '' or coalesce(btrim(p_email), '') = '' then
    raise exception 'missing required fields';
  end if;
  if v_requested = 0 then
    raise exception 'select at least one advertising space';
  end if;
  if v_requested > 50 then
    raise exception 'too many advertising spaces';
  end if;

  select * into v_settings from public.app_settings where id = 1;

  insert into public.enquiries (company, contact_name, phone, email, start_date, end_date, budget, requirements)
  values (left(btrim(p_company), 200), left(btrim(p_contact_name), 200), left(btrim(p_phone), 30),
          left(btrim(p_email), 200), p_start_date, p_end_date, p_budget, left(coalesce(p_requirements, ''), 4000))
  returning id, code into v_id, v_code;

  if p_hoarding_ids is not null then
    insert into public.enquiry_hoardings (enquiry_id, hoarding_id, monthly_rate)
    select v_id, h.id,
      coalesce(h.campaign_price,
        round(h.monthly_price * (1 - coalesce(h.discount_percent, v_settings.global_discount_percent, 0) / 100), 2))
    from public.hoardings h
    where h.id = any (p_hoarding_ids) and h.is_published and h.archived_at is null and h.status <> 'inactive';
    get diagnostics v_n = row_count;
    v_lines := v_lines + v_n;
  end if;

  if p_panel_ids is not null then
    insert into public.enquiry_shelter_items (enquiry_id, shelter_id, panel_id, label, monthly_rate, one_time_charges)
    select v_id, s.id, p.id,
      initcap(p.face) || ' panel' || case when btrim(p.label) <> '' then ' – ' || p.label else '' end,
      p.monthly_price, coalesce(p.installation_charge, 0) + coalesce(p.printing_charge, 0)
    from public.shelter_panels p
    join public.bus_shelters s on s.id = p.shelter_id
    where p.id = any (p_panel_ids) and p.archived_at is null and p.sold_individually and p.status <> 'inactive'
      and s.is_published and s.archived_at is null and s.status <> 'inactive';
    get diagnostics v_n = row_count;
    v_lines := v_lines + v_n;
  end if;

  if p_package_ids is not null then
    insert into public.enquiry_shelter_items (enquiry_id, shelter_id, package_id, label, monthly_rate, one_time_charges)
    select v_id, s.id, k.id, k.name,
      k.monthly_price, coalesce(k.installation_charge, 0) + coalesce(k.printing_charge, 0)
    from public.shelter_packages k
    join public.bus_shelters s on s.id = k.shelter_id
    where k.id = any (p_package_ids) and k.archived_at is null
      and s.is_published and s.archived_at is null and s.status <> 'inactive';
    get diagnostics v_n = row_count;
    v_lines := v_lines + v_n;
  end if;

  if v_lines = 0 then
    raise exception 'no valid advertising spaces selected';
  end if;

  return v_code;
end $$;

grant execute on function public.submit_enquiry(text, text, text, text, date, date, numeric, text, uuid[], uuid[], uuid[])
  to anon, authenticated;
