# File map

## Routes

| URL | File | Notes |
| --- | --- | --- |
| `/` | `src/app/(public)/page.tsx` | Hero, featured hoardings, why-us, contact |
| `/hoardings` | `src/app/(public)/hoardings/page.tsx` | Filters via `searchParams` → `parseHoardingFilters`; grid/map toggle |
| `/hoardings/[code]` | `src/app/(public)/hoardings/[code]/page.tsx` | Gallery, map, booked windows, nearby sites |
| `/enquiry` | `src/app/(public)/enquiry/*` | Cart (localStorage) → `submit_enquiry` RPC → WhatsApp prefill |
| `/admin/login` | `src/app/admin/login/*` | `signIn` / `signOut` actions |
| `/admin` | `src/app/admin/(dashboard)/page.tsx` | Dashboard stats |
| `/admin/hoardings` | `.../hoardings/` | CRUD, `photo-manager.tsx` (browser upload to Storage) |
| `/admin/map` | `.../map/` | Ops map with quick status change |
| `/admin/clients` | `.../clients/` | CRM, archive, timeline |
| `/admin/enquiries` | `.../enquiries/` | Status pipeline, convert/attach client |
| `/admin/bookings` | `.../bookings/` | Booking form (uses `create_booking` RPC), timeline |
| `/admin/proposals` | `.../proposals/` | Builder, versions, share panel |
| `/admin/settings` | `.../settings/` | `app_settings` row (admin only) |
| `/admin/team` | `.../team/` | Assign staff roles (admin only) |
| `/api/admin/proposals/[id]/pdf\|pptx` | `src/app/api/admin/proposals/[id]/[format]/route.ts` | `maxDuration = 60` |
| `/api/admin/export/[type]` | `src/app/api/admin/export/[type]/route.ts` | CSV: hoardings, clients, enquiries, bookings |

## Library

- `lib/env.ts` — `isSupabaseConfigured` (layouts show `SetupNotice` when false), `PHOTO_BUCKET`, `SITE_URL`, `MAP_TILE_URL`.
- `lib/supabase/server.ts` (RSC/actions), `client.ts` (browser), `proxy.ts` (`updateSession`).
- `lib/data/hoardings.ts` — `listHoardings(filters)`, `getHoardingByCode`, `getHoardingById`, `getFilterOptions`,
  `getBookedWindows`, `distanceKm`; `normaliseHoarding` converts numeric strings and sorts photos.
- `lib/data/availability.ts` — `listActiveWindows` (booked date ranges per hoarding).
- `lib/data/settings.ts` — `getSettings()` with `DEFAULT_SETTINGS` fallback.
- `lib/hoarding-view.ts` — `locationLabel`, `primaryPhoto`, `toCartItem`, `googleMapsUrl`.
- `lib/whatsapp.ts` — `whatsappLink(number, text)`, `buildEnquiryMessage`.
- `lib/csv.ts` — BOM + formula-injection-safe CSV.
- `lib/image-resize.ts` — client-side resize to JPEG before upload.
- `lib/geo.ts` — `parseLatLngFromMapsUrl` for pasted Google Maps links.
- `lib/proposal/*` — see the `gas-proposal-exports` skill.

## Scripts

- `scripts/render-sample-proposal.tsx` — mock proposal → `tmp/sample-proposal.{pdf,pptx}`.
- `scripts/stub-server-only.cjs` — lets `tsx` import modules that `import "server-only"`.
- `supabase/tests/migration.test.mjs` — PGlite test of all migrations with Supabase stubs.
