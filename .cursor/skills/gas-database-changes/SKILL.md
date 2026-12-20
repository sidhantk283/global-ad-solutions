---
name: gas-database-changes
description: Workflow for changing the Supabase schema of the Global Ad Solution platform — new migrations, RLS policies, RPC functions, and adding a field to hoardings/clients end-to-end (SQL, types, validation, forms, exports, proposals). Use when adding or changing tables, columns, enums, policies or SQL functions, or when a new data field is requested.
---

# Database changes

## Rules

1. **Never edit an applied migration** (0001–0005 are live; 0006 bus shelters once rolled out). Add `supabase/migrations/NNNN_short_name.sql`
   (next number, zero-padded). Both `npm run db:migrate` and the test runner apply each file separately, in name
   order, each in its own transaction. To test a data migration, seed "before" rows in the runner's
   `if (m.name.startsWith("NNNN"))` hook (see the 0005 legacy-ID seed).
2. Every new table: `alter table … enable row level security;` plus explicit policies using
   `public.is_staff()` (read), `public.can_edit()` (write), `public.is_admin()` (delete/settings).
   Public (anon) access only for data that is safe to publish — mirror the `hoardings` "published" policy.
3. Functions callable by the API must check roles themselves (`if not public.can_edit() then raise exception 'not authorised'`).
   Wrap boolean helpers in `coalesce(…, false)` — a NULL role makes `not can_edit()` NULL, which silently passes.
4. Security-definer functions: `set search_path = public`, and `revoke execute … from public, anon, authenticated`
   for internal ones (see `sync_hoarding_statuses`).
5. Don't name functions after reserved words (`current_role`, `user`, …).
6. Use `create … if not exists` / `create or replace` so a migration can be re-run safely where possible.
7. Booking overlap is enforced by the exclusion constraint on `booking_hoardings` — never replace it with app-only checks.
8. **Nothing is hard-deleted** from inventory: hoardings have no delete policy; use `archived_at` (archive/restore
   actions). Public policies, `hoarding_booked_windows` and `submit_enquiry` must exclude archived rows.
9. Trust fields are guarded in SQL, not just the UI: `hoarding_permission_guard` lets only admins set
   `permission_verified_at` (needs `approved` + a number), stamps `permission_verified_by`, and clears the
   verification when status/number/expiry change. Follow this pattern for any future "verified" flag.
10. Bus shelters (`0006`) reuse the hoarding trigger functions (`hoarding_permission_guard`,
    `hoarding_code_history`) — they only touch columns both tables share, so keep those column names identical.
    `next_inventory_code` checks both `hoardings` and `bus_shelters` for clashes. Child tables of a public
    parent use the security-definer `shelter_is_public(id)` in their read policy. Hosted Supabase needs explicit
    `grant select/insert/update … to anon/authenticated` on new tables.

## Workflow

```
- [ ] Write supabase/migrations/NNNN_name.sql
- [ ] Add assertions to supabase/tests/migration.test.mjs (RLS allow + deny cases)
- [ ] npm run test:db  → must print "ALL CHECKS PASSED"
- [ ] Update TypeScript (types.ts, validation.ts, data/*.ts)
- [ ] Update UI + exports
- [ ] npm run typecheck && npm run lint && npm test && npm run build
- [ ] With the user's approval: npm run backup, then npm run db:migrate (applies only new files)
```

Test helper usage inside `migration.test.mjs`:

```js
await as("authenticated", ADMIN, `insert into public.things (name) values ('x') returning id`);
await expectFail("viewer cannot insert", () => as("authenticated", NOBODY, `insert …`), /row-level security/);
const anon = await as("anon", null, `select * from public.things`); // expect 0 rows for private data
```

## Adding a field to hoardings (end-to-end checklist)

Use an existing field such as `lighting_timings` (text) or `other_charges` (numeric) as the template — search
for it and mirror each hit:

| Step | File |
| --- | --- |
| Column | new migration: `alter table public.hoardings add column facing text not null default '';` |
| Type | `src/lib/types.ts` → `Hoarding` interface |
| Validation | `src/lib/validation.ts` → `hoardingSchema` |
| Admin form | `src/app/admin/(dashboard)/hoardings/hoarding-form.tsx` |
| Public detail | `src/app/(public)/hoardings/[code]/page.tsx` |
| Filters (optional) | `parseHoardingFilters` / `listHoardings` in `src/lib/data/hoardings.ts`, `components/public/catalogue-filters.tsx` |
| CSV export | `src/app/api/admin/export/[type]/route.ts` |
| Proposals | `src/lib/proposal/pdf.tsx` and `pptx.ts` (site page specs) + `scripts/render-sample-proposal.tsx` mock |

Numeric columns come back from PostgREST as strings — convert in `normaliseHoarding`.
New clients fields follow the same path via `clientSchema` and `clients/client-form.tsx`.

## Adding a status value

Postgres enums: `alter type public.enquiry_status add value 'on_hold';` (own migration — see `0004` — because a
new value can't be used in the transaction that adds it). Then update the constant array in `src/lib/types.ts`
and `src/lib/status.ts` (label + colour). Enum values can't be dropped: retire one with a data update plus a
check constraint (see `hoardings_status_supported` retiring `temporarily_unavailable`). Hoarding statuses also
affect `sync_hoarding_statuses()` — `available`/`reserved` → `booked` when a booking covers today, `booked` →
`available` when none does; `under_maintenance` and `inactive` are preserved. Public-facing status lists use
`PUBLIC_HOARDING_STATUSES` (no `inactive`).
