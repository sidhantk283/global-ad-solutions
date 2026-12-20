-- GoanAds rebrand (trading name of Global Ad Solution) + district clean-up. Data only; no schema change.
alter table public.app_settings
  alter column company_name set default 'GoanAds',
  alter column tagline set default 'Goa''s Premium Outdoor Advertising Network',
  alter column proposal_footer set default 'GoanAds · Hoardings · Bus Shelters · Outdoor Media · Goa, India';

-- Only replace values that still carry the old brand, so edits made in Admin → Settings are kept.
update public.app_settings set company_name = 'GoanAds'
where id = 1 and company_name in ('Global Ad Solution', 'Global Ad Solutions');

update public.app_settings set tagline = 'Goa''s Premium Outdoor Advertising Network'
where id = 1 and tagline in ('Impactful outdoor advertising across Goa', 'Premium outdoor advertising across Goa');

update public.app_settings set proposal_footer = 'GoanAds · Hoardings · Bus Shelters · Outdoor Media · Goa, India'
where id = 1 and proposal_footer like 'Global Ad Solution%';

-- "north goa" / "SOUTH GOA" → "North Goa" / "South Goa" so filters and reports group correctly.
update public.hoardings set district = initcap(btrim(district))
where lower(btrim(district)) in ('north goa', 'south goa') and district <> initcap(btrim(district));
