---
name: gas-setup-deploy
description: Setting up, deploying and operating the Global Ad Solution platform — local env, Supabase project, migrations, first admin, staff roles, pg_cron, Vercel deploy and troubleshooting. Use when the user asks to run, install, deploy, configure, add staff, or fix login/permission/upload/export problems.
---

# Setup, deploy & operations

Full user-facing steps are in `README.md` (sections 1–4). Key facts for agents:

## Environment

`.env.local` (copy from `.env.example`): `NEXT_PUBLIC_SUPABASE_URL`, `NEXT_PUBLIC_SUPABASE_ANON_KEY`,
`NEXT_PUBLIC_SITE_URL`, optional `NEXT_PUBLIC_MAP_TILE_URL`. No secrets beyond the anon key; never add a
service-role key to the app. Without Supabase vars every layout renders `SetupNotice`.

## Supabase

1. Apply migrations: `npm run db:migrate` (needs `SUPABASE_DB_URL` in `.env.local`; tracks applied files in
   `app_private.migrations`), then `npm run db:check`. Alternative: paste files into the SQL Editor in order.
   `SUPABASE_DB_URL` is local-only — never add it to Vercel or print it.
2. Disable public sign-ups (Authentication → Sign In / Providers).
3. First admin: create user in Authentication → Users (auto-confirm), then
   `npm run db:admin -- <email>` (or the equivalent `update public.profiles set role = 'admin' …` SQL). Further staff roles via `/admin/team`.
4. Nightly status sync: enable `pg_cron`, then
   `select cron.schedule('sync-hoarding-statuses', '5 0 * * *', $$select public.sync_hoarding_statuses()$$);`

## Vercel

Import repo → set the env vars → deploy. Set Supabase Auth "Site URL" to the production domain.
Production is `https://goanads.vercel.app` (`NEXT_PUBLIC_SITE_URL`). Previous hosts are listed in
`LEGACY_HOSTS` in `next.config.ts` and 308 to `NEXT_PUBLIC_SITE_URL`; add the old host there when the domain
changes again. Change env values with `vercel env update` (the CLI refuses `env rm` without human approval).
Proposal downloads run in a Node serverless function (`maxDuration = 60`).

## Troubleshooting

| Symptom | Cause / fix |
| --- | --- |
| Login works but "no access" | `profiles.role` is NULL → assign a role |
| "You do not have permission" on save | Role is `viewer`, or RLS policy missing for a new table |
| Photo upload fails | Not JPEG/PNG, >10 MB, bucket/policies missing (re-run migration storage section) |
| "Date conflict" on booking | Overlapping active booking (exclusion constraint) — expected behaviour |
| Statuses stale | pg_cron not scheduled; any booking save also refreshes |
| PDF shows placeholders instead of photos/maps | Photo URLs unreachable from server or OSM tiles blocked/timeouts (8 s) |
| Styles missing after config edit | `turbopack.rules` Tailwind loader removed from `next.config.ts` |
| Images not shown on site | Supabase host missing from `images.remotePatterns` |

## Health checks

```bash
npm run typecheck && npm run lint && npm run build
npm run test:db
npm run sample:proposal
```
