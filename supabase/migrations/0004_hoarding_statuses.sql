-- New availability statuses. Enum values must be committed before they can be used,
-- so they live in their own migration (0005 uses them).
alter type public.hoarding_status add value if not exists 'reserved';
alter type public.hoarding_status add value if not exists 'inactive';
