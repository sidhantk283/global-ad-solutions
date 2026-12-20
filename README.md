# GoanAds — Goa's Premium Outdoor Advertising Network

GoanAds is the trading name of Global Ad Solution. Public catalogue of hoardings (and, from Stage 3, bus
shelters) across Goa plus a private admin for inventory, clients, enquiries, bookings and client-ready
media plans (PDF + PowerPoint).

**Stack:** Next.js 16 (App Router, TypeScript) · Tailwind CSS 4 · Supabase (Postgres, Auth, Storage, RLS) ·
Leaflet + OpenStreetMap · React-PDF · PptxGenJS · Vercel.

---

## 1. Run locally

Requirements: Node.js 20+ and a free Supabase project.

```bash
npm install
cp .env.example .env.local      # then fill in the values (see below)
npm run dev                     # http://localhost:3000
```

| Variable | Where to find it |
| --- | --- |
| `NEXT_PUBLIC_SUPABASE_URL` | Supabase → Project Settings → API → Project URL |
| `NEXT_PUBLIC_SUPABASE_ANON_KEY` | Supabase → Project Settings → API → `anon` public key |
| `NEXT_PUBLIC_SITE_URL` | Public URL of the site (`http://localhost:3000` locally) — used for SEO, sitemap and share links |
| `NEXT_PUBLIC_MAP_TILE_URL` | Optional. Custom XYZ tile URL; defaults to OpenStreetMap |

No service-role key is needed: every query runs as the signed-in user and is enforced by Row Level Security.
Until the Supabase variables are set, the site shows a "Connect Supabase" setup screen.

Useful scripts:

| Command | What it does |
| --- | --- |
| `npm run typecheck` | TypeScript check |
| `npm run lint` | ESLint |
| `npm run build` | Production build |
| `npm run test:db` | Runs the SQL migration in an in-memory Postgres (PGlite) and tests RLS, codes, overlap guard, enquiries and proposals |
| `npm run sample:proposal` | Renders `tmp/sample-proposal.pdf` and `.pptx` from mock data (needs internet for photos/map tiles) — use it to preview template changes |
| `npm run backup` | Read-only backup of every database table (JSON) and all stored photos to `backups/<date-time>/` (needs `SUPABASE_DB_URL`). Run it weekly and before every migration; keep the folder private — it contains client data |

---

## 2. Supabase setup

1. **Create a project** at [supabase.com](https://supabase.com) (choose the Mumbai region for lowest latency in Goa).
2. **Run the migration:** open *SQL Editor → New query*, paste the whole of
   `supabase/migrations/0001_init.sql`, and run it. **Or from your machine:** add `SUPABASE_DB_URL`
   (Supabase → *Connect* → *Session pooler* string, with your DB password) to `.env.local` and run
   `npm run db:migrate` then `npm run db:check`. The runner tracks applied files, so later migrations are
   applied with the same command. This creates:
   - Tables: `profiles`, `app_settings`, `hoardings`, `hoarding_photos`, `clients`, `enquiries`,
     `enquiry_hoardings`, `bookings`, `booking_hoardings`, `pitch_proposals`, `proposal_items`.
   - Auto codes: `GAS-NG-001` / `GAS-SG-001` (hoardings, by district), `ENQ-2026-00001`, `BKG-…`, `PRP-…`.
   - A database-level **double-booking guard** (exclusion constraint) — two active bookings can never
     overlap on the same hoarding.
   - RPCs: `submit_enquiry` (public form), `create_booking`, `hoarding_booked_windows`,
     `refresh_hoarding_statuses`.
   - **RLS policies** on every table: the public can read only *published* hoardings and submit enquiries;
     everything else requires a staff role.
   - The public **storage bucket** `hoarding-photos` (JPEG/PNG, 10 MB max) with staff-only write policies.
3. **Lock down sign-ups:** *Authentication → Sign In / Providers →* turn **off** "Allow new users to sign up".
   Staff accounts are created by an admin (see below).
4. **Nightly status sync (recommended):** hoarding status flips to *Booked* / *Available* automatically when
   bookings start or end. Enable it with *Database → Extensions → pg_cron*, then run:

   ```sql
   select cron.schedule('sync-hoarding-statuses', '5 0 * * *', $$select public.sync_hoarding_statuses()$$);
   ```

   (Statuses are also refreshed whenever a booking is created, edited or cancelled. The cron catches
   bookings that start/end on their own. Times are UTC — `5 0 * * *` is 05:35 IST.)

### Roles

| Role | Can do |
| --- | --- |
| `admin` | Everything, including settings, team roles, archiving hoardings/clients and verifying permissions |
| `sales` | Create/edit hoardings, clients, enquiries, bookings and proposals |
| `viewer` | Read-only access to the admin |
| *(none)* | Signed in but no access — the default for new accounts |

## 3. Create the first admin

1. Supabase → *Authentication → Users → Add user → Create new user*. Enter email + password and tick
   **Auto confirm user**.
2. Run `npm run db:admin -- you@globaladsolutions.in`, or in the SQL Editor:

   ```sql
   update public.profiles set role = 'admin' where email = 'you@globaladsolutions.in';
   ```

3. Sign in at `/admin/login`.
4. Add more staff the same way (step 1), then give them a role from **Admin → Team** — no SQL needed.

Then open **Admin → Settings** and fill in company name, phone, WhatsApp number (with country code, e.g.
`917083375359`), email, address, default GST %, default discount % and the terms shown on proposals.

---

## 4. Deploy to Vercel

1. Push this folder to a GitHub repository.
2. In [Vercel](https://vercel.com) → *Add New → Project* → import the repo (framework auto-detects Next.js).
3. Add the environment variables from section 1. Set `NEXT_PUBLIC_SITE_URL` to your real domain
   (e.g. `https://globaladsolutions.in`).
4. Deploy. Add your custom domain under *Project → Settings → Domains*.
5. In Supabase → *Authentication → URL Configuration* set **Site URL** to the same domain.

PDF/PPTX generation runs in a serverless function (up to 60 s), which fits in the Vercel free tier.
`vercel.json` pins functions to `bom1` (Mumbai) so they sit next to the Supabase database — change it if your
Supabase project is in another region.

---

## 5. Adding hoardings

**Admin → Hoardings → Add hoarding**

- **ID:** leave blank to get the next `GAS-NG-…` (North Goa) or `GAS-SG-…` (South Goa) number. If you change an
  ID later, links using the old one redirect to the new one.
- **Basics:** name, district (North Goa / South Goa), village/area, road, landmark, description.
- **Size & lighting:** width × height in feet (area is calculated), illumination type, lighting timings and
  traffic direction.
- **Location:** click the map to drop the pin, drag to adjust, or paste a Google Maps link to read the
  coordinates. Hoardings without coordinates still appear in the catalogue, just not on maps.
- **Pricing:** monthly price; optional per-hoarding discount % (overrides the global default) or a fixed
  *campaign price* (overrides both); optional GST override; optional one-time *other charges* (e.g. printing
  and mounting) with a description.
- **Status:** Available / Reserved / Booked / Maintenance / Inactive. Booked is set automatically by bookings
  (a Reserved site becomes Booked when its booking starts); Maintenance and Inactive are kept until you change
  them. Inactive sites are hidden from the public site.
- **Permission:** status (not recorded / applied / approved / not required), number and expiry. The website
  shows "Verified" only after an **admin** presses *Mark verified* on the hoarding page; editing the
  permission details removes the verification. The dashboard lists permissions expiring within 60 days.
- **Published:** untick to hide a hoarding from the public site.
- **Photos:** after saving, upload JPEG/PNG photos (resized in the browser before upload), reorder them,
  pick the cover photo and mark lit-up evening shots as *night views* (moon button). Media plans use a night
  view as the second photo when there is one.

Hoardings are never deleted. An admin can **Archive** one from its page (not while it has current or
upcoming bookings): it disappears from the website, staff lists, proposals and new bookings, but its photos
and history are kept. Find it again with the *Archived* filter on **Admin → Hoardings** and press *Restore*.
**Admin → Map** shows every hoarding colour-coded by status, with quick status changes.

## 6. Clients, enquiries and bookings

- **Clients** (*Admin → Clients*): company, brand, contact person, phone, email, GSTIN, address, tags
  (agency, direct, retainer, government, prospect), extra contacts and notes. Each client page shows a
  timeline of their enquiries, proposals and bookings. Archive clients you no longer work with.
- **Enquiries** (*Admin → Enquiries*): everything submitted from the public site arrives as **New** with
  an `ENQ-…` number. Move it through *In discussion → Pitched → Won / Lost / Closed*, convert it into a
  new client or attach it to an existing one, then use *Build pitch* or *Confirm booking* from it.
  **Enquiries never book anything on their own.**
- **Bookings** (*Admin → Bookings → New booking*): choose the client, the hoardings and the dates for each.
  Overlapping dates are rejected with a clear message. The page shows a timeline of upcoming bookings.
  Cancelling a booking frees the dates immediately.

## 7. Generating and sending pitches

1. **Admin → Proposals → New pitch pack** (or *Build pitch* from an enquiry / *New pitch* from a client).
2. Pick the client, the campaign dates, a title and an optional brief / "why these sites" note.
3. Keep **Only free [dates]** ticked to list only hoardings free for the whole period, filter by district or
   road, and select the sites. Each site's rate is pre-filled (discounts applied) and can be adjusted or
   annotated per proposal; reorder sites with the arrows.
4. Save. The proposal page shows the totals and two downloads:
   - **PDF** — A4 landscape: cover, overview map with numbered pins, one page per site (photo, specs,
     location map, price) and a pricing summary with GST and terms.
   - **PowerPoint (.pptx)** — the same content as editable 16:9 slides.
5. **Share:** *WhatsApp* opens WhatsApp with a ready message to the client's number; *Email* opens your
   mail app with a pre-filled draft. Attach the downloaded PDF/PPTX.
6. Click **Mark as sent** (the linked enquiry moves to *Pitched*). Sent proposals are locked — if the client
   asks for changes, use **New version** (v2, v3… keep the same `PRP-` code). When they agree, mark it
   **Accepted** and click **Confirm booking**.

## 8. Reports & exports

The admin dashboard shows inventory by status, occupancy, enquiries, open pitches and upcoming bookings.
The hoardings, clients, enquiries and bookings pages each have an **Export** button (CSV that opens
directly in Excel).

---

## Project layout

```
src/app/(public)/          public site: home, /hoardings, /hoardings/[code], /enquiry
src/app/admin/(dashboard)/ admin pages (each folder has page.tsx + actions.ts)
src/app/api/admin/         PDF/PPTX proposal downloads and CSV exports
src/lib/                   pricing, validation, formatting, data access, auth helpers
src/lib/proposal/          proposal data loading, static maps, PDF and PPTX templates
supabase/migrations/       database schema, RLS and functions
supabase/tests/            PGlite migration tests (npm run test:db)
.cursor/skills/            AI-agent skills documenting how to extend this project
```
