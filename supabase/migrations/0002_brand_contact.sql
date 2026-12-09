-- Company contact person + Global Ad Solution brand details.
alter table public.app_settings
  add column if not exists contact_person text not null default '',
  add column if not exists contact_title text not null default '';

alter table public.app_settings
  alter column company_name set default 'Global Ad Solution',
  alter column tagline set default 'Impactful outdoor advertising across Goa',
  alter column proposal_footer set default 'Global Ad Solution · Hoardings · Bus Stops · Outdoor Media · Goa, India';

update public.app_settings set
  company_name = 'Global Ad Solution',
  tagline = 'Impactful outdoor advertising across Goa',
  phone = '+91 70833 75359',
  email = 'globaladvertising.goa@gmail.com',
  whatsapp_number = '917083375359',
  contact_person = 'Sujal Paikar',
  contact_title = 'Business Development',
  proposal_footer = 'Global Ad Solution · Hoardings · Bus Stops · Outdoor Media · Goa, India'
where id = 1;
