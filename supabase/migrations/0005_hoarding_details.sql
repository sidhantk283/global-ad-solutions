-- Stage 2: hoarding details, permissions, archiving and district-based IDs (GAS-NG-001 / GAS-SG-001).

-- ---------------------------------------------------------------------------
-- Statuses: "Temporarily unavailable" is folded into "Inactive"
-- ---------------------------------------------------------------------------
update public.hoardings set status = 'inactive' where status = 'temporarily_unavailable';
alter table public.hoardings drop constraint if exists hoardings_status_supported;
alter table public.hoardings add constraint hoardings_status_supported check (status <> 'temporarily_unavailable');

-- ---------------------------------------------------------------------------
-- New columns
-- ---------------------------------------------------------------------------
alter table public.hoardings
  add column if not exists lighting_timings text not null default '',
  add column if not exists other_charges numeric(12,2) check (other_charges >= 0),
  add column if not exists other_charges_note text not null default '',
  add column if not exists additional_notes text not null default '',
  add column if not exists permission_status text not null default 'not_recorded'
    check (permission_status in ('not_recorded', 'applied', 'approved', 'not_required')),
  add column if not exists permission_number text not null default '',
  add column if not exists permission_expiry date,
  add column if not exists permission_verified_at timestamptz,
  add column if not exists permission_verified_by uuid references auth.users (id) on delete set null,
  add column if not exists archived_at timestamptz,
  add column if not exists previous_codes text[] not null default '{}';

create index if not exists hoardings_permission_expiry_idx on public.hoardings (permission_expiry)
  where permission_expiry is not null;

alter table public.hoarding_photos
  add column if not exists kind text not null default 'day' check (kind in ('day', 'night'));

-- ---------------------------------------------------------------------------
-- Permission verification: admins only, and it lapses when the permission details change
-- ---------------------------------------------------------------------------
create or replace function public.hoarding_permission_guard()
returns trigger language plpgsql set search_path = public as $$
begin
  if tg_op = 'INSERT' then
    new.permission_verified_at := null;
    new.permission_verified_by := null;
    return new;
  end if;

  if new.permission_verified_at is distinct from old.permission_verified_at then
    if new.permission_verified_at is not null then
      if not public.is_admin() then
        raise exception 'only administrators can verify permissions';
      end if;
      if new.permission_status <> 'approved' or btrim(new.permission_number) = '' then
        raise exception 'record an approved permission and its number before verifying';
      end if;
      new.permission_verified_at := now();
      new.permission_verified_by := auth.uid();
    else
      new.permission_verified_by := null;
    end if;
  else
    new.permission_verified_by := old.permission_verified_by;
    if (new.permission_status, new.permission_number, new.permission_expiry)
       is distinct from (old.permission_status, old.permission_number, old.permission_expiry) then
      new.permission_verified_at := null;
      new.permission_verified_by := null;
    end if;
  end if;
  return new;
end $$;

drop trigger if exists hoardings_permission_guard on public.hoardings;
create trigger hoardings_permission_guard before insert or update on public.hoardings
  for each row execute function public.hoarding_permission_guard();

-- ---------------------------------------------------------------------------
-- Inventory IDs: one counter per prefix (GAS-NG-, GAS-SG-, later GAS-BS-)
-- ---------------------------------------------------------------------------
create table if not exists public.inventory_code_counters (
  prefix text primary key,
  last_value int not null default 0
);
alter table public.inventory_code_counters enable row level security;
revoke all on public.inventory_code_counters from anon, authenticated;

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
    );
  end loop;
  return v_code;
end $$;

revoke execute on function public.next_inventory_code(text) from public, anon, authenticated;

-- Runs as owner so it can call next_inventory_code; trigger functions can't be called directly.
create or replace function public.hoarding_default_code()
returns trigger language plpgsql security definer set search_path = public as $$
begin
  if new.code is null or btrim(new.code) = '' then
    new.code := public.next_inventory_code(
      case lower(btrim(coalesce(new.district, '')))
        when 'north goa' then 'GAS-NG-'
        when 'south goa' then 'GAS-SG-'
        else 'GAS-'
      end);
  end if;
  new.code := upper(btrim(new.code));
  return new;
end $$;

-- Renamed IDs are remembered so old links and printed references keep working.
create or replace function public.hoarding_code_history()
returns trigger language plpgsql as $$
begin
  new.code := upper(btrim(new.code));
  if new.code <> old.code and not (old.code = any (new.previous_codes)) then
    new.previous_codes := array_append(new.previous_codes, old.code);
  end if;
  new.previous_codes := array_remove(new.previous_codes, new.code);
  return new;
end $$;

drop trigger if exists hoardings_code_history on public.hoardings;
create trigger hoardings_code_history before update of code on public.hoardings
  for each row execute function public.hoarding_code_history();

-- GAS01 / GAS-001 → GAS-NG-001 (North Goa) or GAS-SG-001 (South Goa); the number is kept.
update public.hoardings
set code = case lower(btrim(district)) when 'north goa' then 'GAS-NG-' else 'GAS-SG-' end
           || lpad(substring(code from '^GAS-?0*([0-9]+)$'), 3, '0')
where code ~ '^GAS-?[0-9]+$' and lower(btrim(district)) in ('north goa', 'south goa');

insert into public.inventory_code_counters (prefix, last_value)
select left(code, 7), max(substring(code from '([0-9]+)$')::int)
from public.hoardings
where code ~ '^GAS-(NG|SG)-[0-9]+$'
group by left(code, 7)
on conflict (prefix) do update
  set last_value = greatest(public.inventory_code_counters.last_value, excluded.last_value);

-- ---------------------------------------------------------------------------
-- Archiving replaces deletion; archived hoardings disappear from the public site
-- ---------------------------------------------------------------------------
drop policy if exists "hoardings: admin delete" on public.hoardings;

drop policy if exists "hoardings: public read" on public.hoardings;
create policy "hoardings: public read" on public.hoardings
  for select using ((is_published and archived_at is null) or public.is_staff());

drop policy if exists "photos: public read" on public.hoarding_photos;
create policy "photos: public read" on public.hoarding_photos for select using (
  public.is_staff() or exists (
    select 1 from public.hoardings h where h.id = hoarding_id and h.is_published and h.archived_at is null
  )
);

create or replace function public.hoarding_booked_windows(p_hoarding_id uuid)
returns table (start_date date, end_date date)
language sql stable security definer set search_path = public as $$
  select bh.start_date, bh.end_date
  from public.booking_hoardings bh
  join public.hoardings h on h.id = bh.hoarding_id and h.is_published and h.archived_at is null
  where bh.hoarding_id = p_hoarding_id
    and bh.is_active
    and bh.end_date >= current_date
  order by bh.start_date
$$;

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
  where h.id = any (p_hoarding_ids) and h.is_published and h.archived_at is null and h.status <> 'inactive';

  if not found then
    raise exception 'no valid hoardings selected';
  end if;

  return v_code;
end $$;

-- ---------------------------------------------------------------------------
-- Status sync: a booking that covers today turns Available/Reserved into Booked;
-- Booked returns to Available when no booking covers today. Maintenance/Inactive are manual.
-- ---------------------------------------------------------------------------
create or replace function public.sync_hoarding_statuses()
returns void language plpgsql security definer set search_path = public as $$
begin
  update public.hoardings h set status = 'booked'
  where h.status in ('available', 'reserved')
    and exists (
      select 1 from public.booking_hoardings bh
      where bh.hoarding_id = h.id and bh.is_active and current_date between bh.start_date and bh.end_date
    );

  update public.hoardings h set status = 'available'
  where h.status = 'booked'
    and not exists (
      select 1 from public.booking_hoardings bh
      where bh.hoarding_id = h.id and bh.is_active and current_date between bh.start_date and bh.end_date
    );
end $$;

revoke execute on function public.sync_hoarding_statuses() from public, anon, authenticated;
