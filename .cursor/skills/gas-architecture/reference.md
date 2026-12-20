# File map

## Routes

| URL | File | Notes |
| --- | --- | --- |
| `/` | `src/app/(public)/page.tsx` | Hero, category cards (live counts, auto cover photos), featured hoardings + shelters, why-us, contact |
| `/advertising-media` | `src/app/(public)/advertising-media/page.tsx` | Combined listing: `parseMediaFilters` → `hoardingListing`/`shelterListing` → `matchesMediaFilters`; category tabs, grid/map, `SelectAllButton` per category |
| `/hoardings` | `src/app/(public)/hoardings/page.tsx` | Filters via `searchParams` → `parseHoardingFilters`; grid/map toggle |
| `/hoardings/[code]` | `src/app/(public)/hoardings/[code]/page.tsx` | Gallery, map, booked windows, nearby sites |
| `/bus-shelter-advertising` | `src/app/(public)/bus-shelter-advertising/page.tsx` | `parseShelterFilters`; price/availability filtered after the query with `matchesShelterFilters` |
| `/bus-shelter-advertising/[code]` | `.../bus-shelter-advertising/[code]/page.tsx` | Gallery by view, panel table, packages, map; 308 for old codes |
| `/enquiry` | `src/app/(public)/enquiry/*` | Cart (localStorage, hoardings + shelter panels/packages) → `submit_enquiry` RPC → WhatsApp prefill |
| `/admin/login` | `src/app/admin/login/*` | `signIn` / `signOut` actions |
| `/admin` | `src/app/admin/(dashboard)/page.tsx` | Dashboard stats |
| `/admin/hoardings` | `.../hoardings/` | CRUD, `photo-manager.tsx` (browser upload to Storage) |
| `/admin/bus-shelters` | `.../bus-shelters/` | Shelter form, `panel-manager.tsx`, `package-manager.tsx`, `shelter-photo-manager.tsx` (Storage path `shelters/<id>/`) |
| `/admin/map` | `.../map/` | Ops map with quick status change |
| `/admin/clients` | `.../clients/` | CRM, archive, timeline |
| `/admin/enquiries` | `.../enquiries/` | Status pipeline, convert/attach client |
| `/admin/bookings` | `.../bookings/` | Booking form (uses `create_booking` RPC), timeline |
| `/admin/proposals` | `.../proposals/` | Builder, versions, share panel |
| `/admin/settings` | `.../settings/` | `app_settings` row (admin only) |
| `/admin/team` | `.../team/` | Assign staff roles (admin only) |
| `/api/admin/proposals/[id]/pdf\|pptx` | `src/app/api/admin/proposals/[id]/[format]/route.ts` | `maxDuration = 60` |
| `/api/admin/export/[type]` | `src/app/api/admin/export/[type]/route.ts` | CSV: hoardings, bus-shelters (row per panel), clients, enquiries, bookings |

## Library

- `lib/env.ts` — `isSupabaseConfigured` (layouts show `SetupNotice` when false), `PHOTO_BUCKET`, `SITE_URL`, `MAP_TILE_URL`.
- `lib/supabase/server.ts` (RSC/actions), `client.ts` (browser), `proxy.ts` (`updateSession`).
- `lib/data/hoardings.ts` — `listHoardings(filters)`, `getHoardingByCode`, `getHoardingById`, `getFilterOptions`,
  `getBookedWindows`, `distanceKm`; `normaliseHoarding` converts numeric strings and sorts photos.
- `lib/data/shelters.ts` — `listShelters(filters)`, `getShelterByCode` (matches previous codes), `getShelterById`,
  `getShelterFilterOptions`; `normaliseShelter` converts numerics, sorts children, flattens package panel ids.
  Public pages use `listSheltersOrEmpty(context)` so they still render before the shelter migration runs; it
  calls `unstable_rethrow` first so Next's dynamic-usage / `notFound` / `redirect` errors are not swallowed
  (use the same pattern for any other `try/catch` around data loading in a server component).
- `lib/media.ts` — combined hoarding + shelter listings for `/advertising-media`: `MediaListing`,
  `parseMediaFilters`, `matchesMediaFilters` (size ranges overlap; unknown price/size fails that filter),
  `selectable` cart items (available hoarding, or the shelter's available sold-individually panels).
- `lib/shelters.ts` — pure shelter rules: `effectivePanelStatus`, `publicPanels`, `isPackageAvailable`,
  `summariseShelter`, `shelterCartItems`, labels.
- `lib/cart.ts` — `syncCartItems`, `enquiryItemIds` (splits the basket for `submit_enquiry`), `cartTotals`,
  `addCartItems` and `MAX_ENQUIRY_ITEMS` (50). Cart items carry `status` (incl. `"partial"` for packages) for
  `AvailabilityBadge`. Client UI: `enquiry-cart.tsx` (provider, `addMany`), `selection-controls.tsx`
  (`SelectAllButton`, `ClearSelectionButton`), `selection-bar.tsx` (sticky bar in the public layout; the
  WhatsApp float moves up via `useSelectionBarVisible`).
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
