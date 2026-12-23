-- Bus stops are sold as one advertising package: front/side/back display sizes and a single total price.
-- Panel and package tables stay in place so older enquiry history remains readable.

alter table public.bus_shelters
  add column if not exists front_width_ft numeric(8,2),
  add column if not exists front_height_ft numeric(8,2),
  add column if not exists side_width_ft numeric(8,2),
  add column if not exists side_height_ft numeric(8,2),
  add column if not exists back_width_ft numeric(8,2),
  add column if not exists back_height_ft numeric(8,2),
  add column if not exists monthly_price numeric(12,2) not null default 0;

alter table public.bus_shelters drop constraint if exists bus_shelters_front_size;
alter table public.bus_shelters add constraint bus_shelters_front_size check (
  (front_width_ft is null and front_height_ft is null)
  or (front_width_ft is not null and front_height_ft is not null and front_width_ft > 0 and front_height_ft > 0)
);
alter table public.bus_shelters drop constraint if exists bus_shelters_side_size;
alter table public.bus_shelters add constraint bus_shelters_side_size check (
  (side_width_ft is null and side_height_ft is null)
  or (side_width_ft is not null and side_height_ft is not null and side_width_ft > 0 and side_height_ft > 0)
);
alter table public.bus_shelters drop constraint if exists bus_shelters_back_size;
alter table public.bus_shelters add constraint bus_shelters_back_size check (
  (back_width_ft is null and back_height_ft is null)
  or (back_width_ft is not null and back_height_ft is not null and back_width_ft > 0 and back_height_ft > 0)
);
alter table public.bus_shelters drop constraint if exists bus_shelters_monthly_price;
alter table public.bus_shelters add constraint bus_shelters_monthly_price check (monthly_price >= 0);

-- Copy sizes from existing panels when the new fields are still empty.
update public.bus_shelters s set
  front_width_ft = p.width_ft,
  front_height_ft = p.height_ft
from (
  select distinct on (shelter_id) shelter_id, width_ft, height_ft
  from public.shelter_panels
  where face = 'front' and archived_at is null
  order by shelter_id, sort_order
) p
where p.shelter_id = s.id and s.front_width_ft is null and s.front_height_ft is null;

update public.bus_shelters s set
  side_width_ft = p.width_ft,
  side_height_ft = p.height_ft
from (
  select distinct on (shelter_id) shelter_id, width_ft, height_ft
  from public.shelter_panels
  where face in ('left', 'right') and archived_at is null
  order by shelter_id, case face when 'left' then 0 else 1 end, sort_order
) p
where p.shelter_id = s.id and s.side_width_ft is null and s.side_height_ft is null;

update public.bus_shelters s set
  back_width_ft = p.width_ft,
  back_height_ft = p.height_ft
from (
  select distinct on (shelter_id) shelter_id, width_ft, height_ft
  from public.shelter_panels
  where face = 'rear' and archived_at is null
  order by shelter_id, sort_order
) p
where p.shelter_id = s.id and s.back_width_ft is null and s.back_height_ft is null;

-- Prefer an existing full-branding package price as the single shelter price.
update public.bus_shelters s set monthly_price = k.monthly_price
from (
  select distinct on (shelter_id) shelter_id, monthly_price
  from public.shelter_packages
  where kind = 'full_branding' and archived_at is null
  order by shelter_id, sort_order
) k
where k.shelter_id = s.id and s.monthly_price = 0;

-- Whole-shelter enquiry lines have neither a panel nor a package.
alter table public.enquiry_shelter_items drop constraint if exists enquiry_shelter_items_check;
alter table public.enquiry_shelter_items drop constraint if exists enquiry_shelter_items_target;
alter table public.enquiry_shelter_items add constraint enquiry_shelter_items_target check (
  not (panel_id is not null and package_id is not null)
);

drop function if exists public.submit_enquiry(text, text, text, text, date, date, numeric, text, uuid[], uuid[], uuid[]);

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
  p_package_ids uuid[] default null,
  p_shelter_ids uuid[] default null
) returns text
language plpgsql security definer set search_path = public as $$
declare
  v_id uuid;
  v_code text;
  v_settings public.app_settings;
  v_requested int := coalesce(array_length(p_hoarding_ids, 1), 0)
                   + coalesce(array_length(p_panel_ids, 1), 0)
                   + coalesce(array_length(p_package_ids, 1), 0)
                   + coalesce(array_length(p_shelter_ids, 1), 0);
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

  if p_shelter_ids is not null then
    insert into public.enquiry_shelter_items (enquiry_id, shelter_id, label, monthly_rate, one_time_charges)
    select v_id, s.id, 'Bus stop advertising', s.monthly_price, coalesce(s.other_charges, 0)
    from public.bus_shelters s
    where s.id = any (p_shelter_ids) and s.is_published and s.archived_at is null and s.status <> 'inactive';
    get diagnostics v_n = row_count;
    v_lines := v_lines + v_n;
  end if;

  -- Older baskets may still hold panel or package ids.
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

grant execute on function public.submit_enquiry(text, text, text, text, date, date, numeric, text, uuid[], uuid[], uuid[], uuid[])
  to anon, authenticated;
