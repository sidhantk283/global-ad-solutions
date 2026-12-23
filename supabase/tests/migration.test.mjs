import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const target = process.argv[2] ?? "supabase/migrations";
// Applied one file at a time, like `npm run db:migrate` (new enum values must be committed before use).
const migrations = statSync(target).isDirectory()
  ? readdirSync(target).filter((f) => f.endsWith(".sql")).sort().map((f) => ({ name: f, sql: readFileSync(join(target, f), "utf8") }))
  : [{ name: target, sql: readFileSync(target, "utf8") }];
const db = new PGlite({ extensions: { btree_gist } });

// Minimal Supabase stubs
await db.exec(`
  create role anon nologin; create role authenticated nologin;
  create schema auth; create schema storage;
  create table auth.users (id uuid primary key, email text, raw_user_meta_data jsonb default '{}');
  create function auth.uid() returns uuid language sql stable as $$ select nullif(current_setting('request.jwt.claim.sub', true), '')::uuid $$;
  create table storage.buckets (id text primary key, name text, public boolean, file_size_limit bigint, allowed_mime_types text[]);
  create table storage.objects (id uuid primary key default gen_random_uuid(), bucket_id text, name text);
  alter table storage.objects enable row level security;
  grant usage on schema public, auth, storage to anon, authenticated;
  grant execute on function auth.uid() to anon, authenticated;
`);

for (const m of migrations) {
  if (m.name.startsWith("0007")) {
    // Shelter created under the panel model: 0007 should copy sizes and the full-branding price.
    await db.exec(`
      insert into public.bus_shelters (id, code, name, district) values
        ('aaaaaaaa-0007-4000-8000-000000000001', 'GAS-BS-900', 'Backfill stop', 'North Goa');
      insert into public.shelter_panels (shelter_id, face, width_ft, height_ft, monthly_price, sort_order) values
        ('aaaaaaaa-0007-4000-8000-000000000001', 'front', 8, 4, 9000, 0),
        ('aaaaaaaa-0007-4000-8000-000000000001', 'left', 3, 5, 4000, 1),
        ('aaaaaaaa-0007-4000-8000-000000000001', 'rear', 8, 4, 7000, 2);
      insert into public.shelter_packages (shelter_id, name, kind, monthly_price) values
        ('aaaaaaaa-0007-4000-8000-000000000001', 'Full shelter branding', 'full_branding', 150000);
    `);
  }
  if (m.name.startsWith("0005")) {
    // Pre-Stage-2 data: old-style IDs and the retired "temporarily unavailable" status.
    await db.exec(`
      insert into public.hoardings (code, name, district, width_ft, height_ft, monthly_price, status) values
        ('GAS07', 'Legacy North', 'north goa', 40, 40, 150000, 'available'),
        ('GAS-003', 'Legacy South', 'South Goa', 20, 10, 40000, 'temporarily_unavailable');
    `);
  }
  await db.exec(m.sql);
}
await db.exec(`
  grant select, insert, update, delete on all tables in schema public to anon, authenticated;
  grant usage, select on all sequences in schema public to anon, authenticated;
`);
console.log("✓ migration applied");

const ok = (label) => console.log("✓", label);
const expectFail = async (label, fn, match) => {
  try { await fn(); console.log("✗ expected failure:", label); process.exitCode = 1; }
  catch (e) { if (match && !String(e.message).match(match)) { console.log("✗", label, "wrong error:", e.message); process.exitCode = 1; } else ok(`${label} (${e.message.slice(0, 70)})`); }
};
const as = async (role, uid, sql, params) => {
  return db.transaction(async (tx) => {
    await tx.exec(`set local role ${role}`);
    await tx.query(`select set_config('request.jwt.claim.sub', $1, true)`, [uid ?? ""]);
    return tx.query(sql, params);
  });
};

const ADMIN = "11111111-1111-1111-1111-111111111111";
const NOBODY = "22222222-2222-2222-2222-222222222222";
await db.exec(`insert into auth.users (id, email) values ('${ADMIN}', 'admin@x.com'), ('${NOBODY}', 'nobody@x.com')`);
const profiles = await db.query("select id, role from public.profiles order by email");
if (profiles.rows.length !== 2) throw new Error("profile trigger failed");
ok("profile trigger creates profiles with no role");
await db.exec(`update public.profiles set role = 'admin' where id = '${ADMIN}'`);

// Hoardings as admin
const h1 = await as("authenticated", ADMIN, `insert into public.hoardings (name, district, width_ft, height_ft, monthly_price, lat, lng) values ('Patto Bridge', 'North Goa', 40, 20, 50000, 15.49, 73.83) returning id, code, area_sqft`);
const h2 = await as("authenticated", ADMIN, `insert into public.hoardings (code, name, width_ft, height_ft, monthly_price, discount_percent, is_published) values ('custom-9', 'Hidden Site', 20, 10, 30000, 10, false) returning id, code`);
console.log("  codes:", h1.rows[0].code, h2.rows[0].code, "area:", h1.rows[0].area_sqft);
if (h1.rows[0].code !== "GAS-NG-008" || h2.rows[0].code !== "CUSTOM-9") throw new Error(`code trigger: ${h1.rows[0].code}`);
ok("auto (continues after legacy GAS07) + custom hoarding codes");

await expectFail("user without role cannot insert hoarding", () =>
  as("authenticated", NOBODY, `insert into public.hoardings (name, width_ft, height_ft, monthly_price) values ('x', 1, 1, 1)`), /row-level security/);

const anonH = await as("anon", null, `select code from public.hoardings`);
if (anonH.rows.some((r) => r.code === "CUSTOM-9") || !anonH.rows.some((r) => r.code === "GAS-NG-008")) throw new Error("anon should only see published");
ok("anon sees only published hoardings");
const anonClients = await as("anon", null, `select * from public.clients`);
if (anonClients.rows.length !== 0) throw new Error("anon read clients");
ok("anon cannot read clients");

// Enquiry as anon
const enq = await as("anon", null, `select public.submit_enquiry('Acme', 'Ravi', '9876543210', 'r@acme.com', '2027-01-01', '2027-01-31', 100000, 'Need lit', array[$1::uuid, $2::uuid]) as code`, [h1.rows[0].id, h2.rows[0].id]);
console.log("  enquiry code:", enq.rows[0].code);
const items = await db.query(`select count(*)::int n from public.enquiry_hoardings`);
if (items.rows[0].n !== 1) throw new Error("unpublished hoarding should be excluded from enquiry");
ok("anon enquiry submitted; unpublished site excluded");
const anonEnq = await as("anon", null, `select * from public.enquiries`);
if (anonEnq.rows.length) throw new Error("anon can read enquiries");
ok("anon cannot read enquiries");
await expectFail("enquiry with no hoardings rejected", () =>
  as("anon", null, `select public.submit_enquiry('A', 'B', '1234567', 'a@b.c', null, null, null, '', array[]::uuid[])`), /at least one/);
await expectFail("anon cannot call create_booking", () =>
  as("anon", null, `select public.create_booking(null, null, null, '', '[]'::jsonb)`), /not authorised|permission/);
await expectFail("anon cannot call sync_hoarding_statuses", () => as("anon", null, `select public.sync_hoarding_statuses()`), /permission denied/);

// Client + bookings
const client = await as("authenticated", ADMIN, `insert into public.clients (company, tags) values ('Acme', '{prospect}') returning id`);
const cid = client.rows[0].id;
const today = new Date().toISOString().slice(0, 10);
const plus = (d) => new Date(Date.now() + d * 86400000).toISOString().slice(0, 10);
const bk = await as("authenticated", ADMIN, `select public.create_booking($1, null, null, 'PO-1', $2::jsonb) as id`, [cid, JSON.stringify([{ hoarding_id: h1.rows[0].id, start_date: today, end_date: plus(29), monthly_rate: 45000 }])]);
const booking = await db.query(`select code, total_amount from public.bookings where id = $1`, [bk.rows[0].id]);
console.log("  booking:", booking.rows[0]);
if (Number(booking.rows[0].total_amount) !== 45000) throw new Error("total should be 30 days = 1 month");
const st = await db.query(`select status from public.hoardings where id = $1`, [h1.rows[0].id]);
if (st.rows[0].status !== "booked") throw new Error("status should be booked");
ok("booking created, total computed, hoarding marked booked");

await expectFail("overlapping booking blocked", () =>
  as("authenticated", ADMIN, `select public.create_booking($1, null, null, '', $2::jsonb)`, [cid, JSON.stringify([{ hoarding_id: h1.rows[0].id, start_date: plus(10), end_date: plus(40), monthly_rate: 1 }])]), /booking_hoardings_no_overlap|exclusion|conflicting key/);

await as("authenticated", ADMIN, `select public.create_booking($1, null, null, '', $2::jsonb) as id`, [cid, JSON.stringify([{ hoarding_id: h1.rows[0].id, start_date: plus(30), end_date: plus(60), monthly_rate: 45000 }])]);
ok("adjacent (non-overlapping) booking allowed");

// Cancel first booking -> frees dates
await as("authenticated", ADMIN, `update public.booking_hoardings set is_active = false where booking_id = $1`, [bk.rows[0].id]);
await as("authenticated", ADMIN, `select public.refresh_hoarding_statuses()`);
const st2 = await db.query(`select status from public.hoardings where id = $1`, [h1.rows[0].id]);
if (st2.rows[0].status !== "available") throw new Error("status should revert to available");
ok("cancel + refresh returns hoarding to available");

// Manual statuses are preserved
await as("authenticated", ADMIN, `update public.hoardings set status = 'under_maintenance' where id = $1`, [h1.rows[0].id]);
await as("authenticated", ADMIN, `select public.refresh_hoarding_statuses()`);
const st3 = await db.query(`select status from public.hoardings where id = $1`, [h1.rows[0].id]);
if (st3.rows[0].status !== "under_maintenance") throw new Error("manual status overwritten");
ok("manual maintenance status preserved by refresh");

const windows = await as("anon", null, `select * from public.hoarding_booked_windows($1)`, [h1.rows[0].id]);
console.log("  public booked windows:", windows.rows.length);
ok("public booked windows readable by anon");

// Proposals + versions
const pr = await as("authenticated", ADMIN, `insert into public.pitch_proposals (client_id, title, start_date, end_date) values ($1, 'Pitch', $2, $3) returning id, code, version`, [cid, plus(1), plus(30)]);
await as("authenticated", ADMIN, `insert into public.pitch_proposals (code, version, parent_id, client_id, title, start_date, end_date) values ($1, 2, $2, $3, 'Pitch v2', $4, $5)`, [pr.rows[0].code, pr.rows[0].id, cid, plus(1), plus(30)]);
await as("authenticated", ADMIN, `insert into public.proposal_items (proposal_id, hoarding_id, monthly_rate) values ($1, $2, 45000)`, [pr.rows[0].id, h2.rows[0].id]);
console.log("  proposal:", pr.rows[0].code);
ok("proposal + version + items");

await expectFail("settings update by non-admin blocked", async () => {
  const r = await as("authenticated", NOBODY, `update public.app_settings set phone = 'x' returning id`);
  if (!r.rows.length) throw new Error("no rows updated (RLS)");
});
const del = await as("authenticated", ADMIN, `delete from public.hoardings where id = $1 returning id`, [h1.rows[0].id]).catch((e) => e);
if (!(del instanceof Error) && del.rows.length) throw new Error("hoarding was deleted");
ok("hoardings cannot be deleted, even by an admin (archive instead)");

// 0003 GoanAds brand: settings renamed, re-running keeps admin edits, districts normalised
const BRAND_SQL = join(target, "0003_goanads_brand.sql");
if (statSync(target).isDirectory()) {
  const s1 = await db.query(`select company_name, tagline from public.app_settings where id = 1`);
  if (s1.rows[0].company_name !== "GoanAds") throw new Error(`company_name is ${s1.rows[0].company_name}`);
  ok("settings rebranded to GoanAds");
  await db.exec(`update public.app_settings set company_name = 'GoanAds Media' where id = 1`);
  await db.exec(`insert into public.hoardings (code, name, district, width_ft, height_ft, monthly_price) values ('LOW-1', 'x', 'north goa', 1, 1, 1), ('LOW-2', 'y', ' SOUTH GOA', 1, 1, 1), ('LOW-3', 'z', 'Bardez', 1, 1, 1)`);
  await db.exec(readFileSync(BRAND_SQL, "utf8"));
  const s2 = await db.query(`select company_name from public.app_settings where id = 1`);
  if (s2.rows[0].company_name !== "GoanAds Media") throw new Error("re-running 0003 overwrote an admin edit");
  const d = await db.query(`select code, district from public.hoardings where code like 'LOW-%' order by code`);
  if (d.rows.map((r) => r.district).join("|") !== "North Goa|South Goa|Bardez") throw new Error(`districts: ${JSON.stringify(d.rows)}`);
  ok("0003 is re-runnable, keeps admin edits and normalises districts");
}

// 0005 Stage 2: renamed IDs, district counters, permissions, archiving, statuses
const legacy = await db.query(`select code, previous_codes, status from public.hoardings where name like 'Legacy %' order by name`);
const [north, south] = legacy.rows;
if (north.code !== "GAS-NG-007" || north.previous_codes.join() !== "GAS07") throw new Error(`north rename: ${JSON.stringify(north)}`);
if (south.code !== "GAS-SG-003" || south.previous_codes.join() !== "GAS-003") throw new Error(`south rename: ${JSON.stringify(south)}`);
if (south.status !== "inactive") throw new Error("temporarily_unavailable should become inactive");
ok("legacy IDs renamed (GAS07 → GAS-NG-007, GAS-003 → GAS-SG-003) with old codes kept; retired status → inactive");

const sg = await as("authenticated", ADMIN, `insert into public.hoardings (name, district, width_ft, height_ft, monthly_price) values ('Margao', 'South Goa', 10, 10, 1) returning id, code`);
if (sg.rows[0].code !== "GAS-SG-004") throw new Error(`south counter: ${sg.rows[0].code}`);
ok("South Goa counter continues from the highest existing number (GAS-SG-004)");

await as("authenticated", ADMIN, `update public.hoardings set code = 'gas-sg-104' where id = $1`, [sg.rows[0].id]);
const renamed = await db.query(`select code, previous_codes from public.hoardings where id = $1`, [sg.rows[0].id]);
if (renamed.rows[0].code !== "GAS-SG-104" || renamed.rows[0].previous_codes.join() !== "GAS-SG-004") throw new Error(`code history: ${JSON.stringify(renamed.rows[0])}`);
ok("editing an ID upper-cases it and remembers the old one for redirects");

await expectFail("staff cannot call next_inventory_code directly", () => as("authenticated", ADMIN, `select public.next_inventory_code('GAS-NG-')`), /permission denied/);
const counters = await as("authenticated", ADMIN, `select * from public.inventory_code_counters`);
if (counters.rows.length) throw new Error("counters readable via API");
ok("ID counters are not readable through the API");

const SALES = "33333333-3333-3333-3333-333333333333";
await db.exec(`insert into auth.users (id, email) values ('${SALES}', 'sales@x.com'); update public.profiles set role = 'sales' where id = '${SALES}'`);
const hid = h1.rows[0].id;
await expectFail("admin cannot verify without an approved permission number", () =>
  as("authenticated", ADMIN, `update public.hoardings set permission_verified_at = now() where id = $1`, [hid]), /approved permission/);
await as("authenticated", SALES, `update public.hoardings set permission_status = 'approved', permission_number = 'CCP/2026/77', permission_expiry = '2027-03-31' where id = $1`, [hid]);
await expectFail("sales cannot verify a permission", () =>
  as("authenticated", SALES, `update public.hoardings set permission_verified_at = now() where id = $1`, [hid]), /only administrators/);
await as("authenticated", ADMIN, `update public.hoardings set permission_verified_at = now() where id = $1`, [hid]);
let perm = await db.query(`select permission_verified_at, permission_verified_by from public.hoardings where id = $1`, [hid]);
if (!perm.rows[0].permission_verified_at || perm.rows[0].permission_verified_by !== ADMIN) throw new Error("admin verification not recorded");
await as("authenticated", SALES, `update public.hoardings set monthly_price = 51000, permission_verified_by = $2 where id = $1`, [hid, SALES]);
perm = await db.query(`select permission_verified_at, permission_verified_by from public.hoardings where id = $1`, [hid]);
if (!perm.rows[0].permission_verified_at || perm.rows[0].permission_verified_by !== ADMIN) throw new Error("unrelated edit changed verification");
await as("authenticated", SALES, `update public.hoardings set permission_number = 'CCP/2026/78' where id = $1`, [hid]);
perm = await db.query(`select permission_verified_at from public.hoardings where id = $1`, [hid]);
if (perm.rows[0].permission_verified_at) throw new Error("changing the permission number should clear verification");
const fresh = await as("authenticated", ADMIN, `insert into public.hoardings (name, district, width_ft, height_ft, monthly_price, permission_status, permission_number, permission_verified_at) values ('x', 'North Goa', 1, 1, 1, 'approved', 'P1', now()) returning permission_verified_at`);
if (fresh.rows[0].permission_verified_at) throw new Error("insert must not start verified");
ok("permission verification: admin only, needs an approved number, lapses when details change, can't be forged");

await as("authenticated", ADMIN, `insert into public.hoarding_photos (hoarding_id, storage_path, url, kind) values ($1, 'p', 'u', 'night')`, [sg.rows[0].id]);
await expectFail("photo kind must be day or night", () =>
  as("authenticated", ADMIN, `insert into public.hoarding_photos (hoarding_id, storage_path, url, kind) values ($1, 'p', 'u', 'dusk')`, [sg.rows[0].id]), /check constraint/);
await as("authenticated", ADMIN, `update public.hoardings set archived_at = now() where id = $1`, [sg.rows[0].id]);
const anonArchived = await as("anon", null, `select id from public.hoardings where id = $1`, [sg.rows[0].id]);
const anonPhotos = await as("anon", null, `select id from public.hoarding_photos where hoarding_id = $1`, [sg.rows[0].id]);
const staffArchived = await as("authenticated", SALES, `select id from public.hoardings where id = $1`, [sg.rows[0].id]);
if (anonArchived.rows.length || anonPhotos.rows.length || staffArchived.rows.length !== 1) throw new Error("archived visibility");
await expectFail("archived hoarding cannot be enquired", () =>
  as("anon", null, `select public.submit_enquiry('A', 'B', '1234567', 'a@b.c', null, null, null, '', array[$1::uuid])`, [sg.rows[0].id]), /no valid advertising spaces/);
ok("archived hoardings and their photos are hidden from the public and excluded from enquiries; staff still see them");

const res = await as("authenticated", ADMIN, `insert into public.hoardings (name, district, width_ft, height_ft, monthly_price, status) values ('Reserved', 'North Goa', 1, 1, 1, 'reserved') returning id`);
await as("authenticated", ADMIN, `select public.create_booking($1, null, null, '', $2::jsonb)`, [cid, JSON.stringify([{ hoarding_id: res.rows[0].id, start_date: today, end_date: plus(5), monthly_rate: 1 }])]);
const resStatus = await db.query(`select status from public.hoardings where id = $1`, [res.rows[0].id]);
if (resStatus.rows[0].status !== "booked") throw new Error(`reserved + booking today should be booked, got ${resStatus.rows[0].status}`);
ok("a booking starting today turns a Reserved hoarding into Booked");

// 0006 Stage 3: bus shelters, panels, packages, photos, shelter enquiries
const bs = await as("authenticated", SALES, `insert into public.bus_shelters (name, district, area, lat, lng) values ('Mapusa KTC', 'North Goa', 'Mapusa', 15.59, 73.81) returning id, code`);
const bs2 = await as("authenticated", ADMIN, `insert into public.bus_shelters (code, name, district) values ('gas-bs-777', 'Custom', 'South Goa') returning id, code`);
const bs3 = await as("authenticated", ADMIN, `insert into public.bus_shelters (name, district, is_published) values ('Hidden stop', 'North Goa', false) returning id, code`);
if (bs.rows[0].code !== "GAS-BS-001" || bs2.rows[0].code !== "GAS-BS-777" || bs3.rows[0].code !== "GAS-BS-002") {
  throw new Error(`shelter codes: ${bs.rows[0].code} ${bs2.rows[0].code} ${bs3.rows[0].code}`);
}
ok("bus shelter IDs: GAS-BS-001, GAS-BS-002 (custom IDs allowed, upper-cased)");
await expectFail("shelter status is shelter-wide only (no booked/reserved)", () =>
  as("authenticated", ADMIN, `update public.bus_shelters set status = 'booked' where id = $1`, [bs.rows[0].id]), /check constraint/);
await expectFail("user without role cannot add a shelter", () =>
  as("authenticated", NOBODY, `insert into public.bus_shelters (name) values ('x')`), /row-level security/);

const sid = bs.rows[0].id;
const panels = await as("authenticated", SALES, `insert into public.shelter_panels (shelter_id, face, width_ft, height_ft, monthly_price, installation_charge, printing_charge, backlit, sold_individually, sort_order) values
  ($1, 'front', 10, 5, 15000, 2000, 3000, true, true, 0),
  ($1, 'left', 4, 6, 6000, null, null, false, true, 1),
  ($1, 'rear', 10, 5, 12000, null, null, false, false, 2) returning id, face, area_sqft`, [sid]);
const [front, left, rear] = panels.rows;
if (Number(front.area_sqft) !== 50) throw new Error("panel area");
const pkg = await as("authenticated", SALES, `insert into public.shelter_packages (shelter_id, name, kind, monthly_price, installation_charge) values ($1, 'Full shelter branding', 'full_branding', 28000, 5000) returning id`, [sid]);
await as("authenticated", SALES, `insert into public.shelter_package_panels (package_id, panel_id) values ($1, $2), ($1, $3), ($1, $4)`, [pkg.rows[0].id, front.id, left.id, rear.id]);
const otherPanel = await as("authenticated", ADMIN, `insert into public.shelter_panels (shelter_id, face, width_ft, height_ft, monthly_price) values ($1, 'front', 1, 1, 1) returning id`, [bs2.rows[0].id]);
await expectFail("a package can't include another shelter's panel", () =>
  as("authenticated", SALES, `insert into public.shelter_package_panels (package_id, panel_id) values ($1, $2)`, [pkg.rows[0].id, otherPanel.rows[0].id]), /its own shelter/);
ok("panels (area calculated) and a full-branding package across three faces");

await as("authenticated", SALES, `insert into public.bus_shelter_photos (shelter_id, panel_id, storage_path, url, view) values ($1, $2, 'p', 'u', 'panel'), ($1, null, 'p2', 'u2', 'night')`, [sid, front.id]);
await expectFail("photo view must be a known type", () =>
  as("authenticated", SALES, `insert into public.bus_shelter_photos (shelter_id, storage_path, url, view) values ($1, 'p', 'u', 'aerial')`, [sid]), /check constraint/);

const anonShelters = await as("anon", null, `select code from public.bus_shelters order by code`);
const anonHiddenPanels = await as("anon", null, `select id from public.shelter_panels where shelter_id = $1`, [bs3.rows[0].id]);
if (anonShelters.rows.some((r) => r.code === bs3.rows[0].code) || !anonShelters.rows.some((r) => r.code === "GAS-BS-001")) throw new Error("anon shelter visibility");
if (anonHiddenPanels.rows.length) throw new Error("anon sees panels of an unpublished shelter");
const anonPanels = await as("anon", null, `select id from public.shelter_panels where shelter_id = $1`, [sid]);
const anonPkgPanels = await as("anon", null, `select panel_id from public.shelter_package_panels where package_id = $1`, [pkg.rows[0].id]);
const anonPhotosBs = await as("anon", null, `select id from public.bus_shelter_photos where shelter_id = $1`, [sid]);
if (anonPanels.rows.length !== 3 || anonPkgPanels.rows.length !== 3 || anonPhotosBs.rows.length !== 2) throw new Error("anon should see published shelter details");
await expectFail("anon cannot add panels", () =>
  as("anon", null, `insert into public.shelter_panels (shelter_id, face, width_ft, height_ft, monthly_price) values ($1, 'right', 1, 1, 1)`, [sid]), /row-level security/);
ok("public sees published shelters with panels, packages and photos; unpublished ones stay hidden");

const mixed = await as("anon", null,
  `select public.submit_enquiry('Shelter Co', 'Asha', '9876500000', 'a@s.co', null, null, null, '', array[$1::uuid], array[$2::uuid, $3::uuid], array[$4::uuid]) as code`,
  [h1.rows[0].id, front.id, rear.id, pkg.rows[0].id]);
const lines = await db.query(`select e.code, i.label, i.monthly_rate, i.one_time_charges, i.panel_id, i.package_id
  from public.enquiry_shelter_items i join public.enquiries e on e.id = i.enquiry_id where e.code = $1 order by i.label`, [mixed.rows[0].code]);
const hoardingLines = await db.query(`select count(*)::int n from public.enquiry_hoardings eh join public.enquiries e on e.id = eh.enquiry_id where e.code = $1`, [mixed.rows[0].code]);
const labels = lines.rows.map((r) => `${r.label}:${Number(r.monthly_rate)}:${Number(r.one_time_charges)}`);
if (hoardingLines.rows[0].n !== 1 || labels.join("|") !== "Front panel:15000:5000|Full shelter branding:28000:5000") {
  throw new Error(`mixed enquiry lines: ${hoardingLines.rows[0].n} ${labels.join("|")}`);
}
ok("one enquiry can mix hoardings, shelter panels and packages; panels sold only in packages are skipped; rates snapshotted");

await expectFail("enquiry with only invalid shelter items fails", () =>
  as("anon", null, `select public.submit_enquiry('A', 'B', '1234567', 'a@b.c', null, null, null, '', null, array[$1::uuid])`, [rear.id]), /no valid advertising spaces/);
const anonLines = await as("anon", null, `select id from public.enquiry_shelter_items`);
if (anonLines.rows.length) throw new Error("anon can read enquiry lines");

await as("authenticated", ADMIN, `update public.shelter_panels set archived_at = now() where id = $1`, [left.id]);
const anonAfterArchive = await as("anon", null, `select id from public.shelter_panels where shelter_id = $1`, [sid]);
if (anonAfterArchive.rows.length !== 2) throw new Error("archived panel still public");
const delPanel = await as("authenticated", ADMIN, `delete from public.shelter_panels where id = $1 returning id`, [front.id]).catch((e) => e);
const delShelter = await as("authenticated", ADMIN, `delete from public.bus_shelters where id = $1 returning id`, [sid]).catch((e) => e);
if ((!(delPanel instanceof Error) && delPanel.rows.length) || (!(delShelter instanceof Error) && delShelter.rows.length)) throw new Error("shelter data was deleted");
ok("panels and shelters are archived, never deleted (even by an admin)");

await as("authenticated", SALES, `update public.bus_shelters set permission_status = 'approved', permission_number = 'MMC/9' where id = $1`, [sid]);
await expectFail("sales cannot verify a shelter permission", () =>
  as("authenticated", SALES, `update public.bus_shelters set permission_verified_at = now() where id = $1`, [sid]), /only administrators/);
await as("authenticated", ADMIN, `update public.bus_shelters set permission_verified_at = now() where id = $1`, [sid]);
await as("authenticated", SALES, `update public.bus_shelters set code = 'GAS-BS-050' where id = $1`, [sid]);
const shelterRow = await db.query(`select permission_verified_by, previous_codes from public.bus_shelters where id = $1`, [sid]);
if (shelterRow.rows[0].permission_verified_by !== ADMIN || shelterRow.rows[0].previous_codes.join() !== "GAS-BS-001") throw new Error("shelter guard/history");
ok("shelter permissions use the same admin-only verification; renamed shelter IDs are remembered");

await as("authenticated", ADMIN, `update public.bus_shelters set archived_at = now() where id = $1`, [sid]);
const anonArchivedBs = await as("anon", null, `select id from public.bus_shelters where id = $1`, [sid]);
const anonArchivedPanels = await as("anon", null, `select id from public.shelter_panels where shelter_id = $1`, [sid]);
if (anonArchivedBs.rows.length || anonArchivedPanels.rows.length) throw new Error("archived shelter still public");
await expectFail("archived shelter cannot be enquired", () =>
  as("anon", null, `select public.submit_enquiry('A', 'B', '1234567', 'a@b.c', null, null, null, '', null, null, array[$1::uuid])`, [pkg.rows[0].id]), /no valid advertising spaces/);
const hoardingCodeAfter = await as("authenticated", ADMIN, `insert into public.hoardings (name, district, width_ft, height_ft, monthly_price) values ('After shelters', 'North Goa', 1, 1, 1) returning code`);
if (!/^GAS-NG-\d{3}$/.test(hoardingCodeAfter.rows[0].code)) throw new Error("hoarding codes still work");
ok("archived shelters disappear from the public site and enquiries; hoarding IDs unaffected");

// 0007: one package price and front/side/back sizes on the shelter itself
const backfill = await db.query(`select front_width_ft, front_height_ft, side_width_ft, side_height_ft, back_width_ft, back_height_ft, monthly_price
  from public.bus_shelters where code = 'GAS-BS-900'`);
if (
  Number(backfill.rows[0].front_width_ft) !== 8 || Number(backfill.rows[0].front_height_ft) !== 4
  || Number(backfill.rows[0].side_width_ft) !== 3 || Number(backfill.rows[0].side_height_ft) !== 5
  || Number(backfill.rows[0].back_width_ft) !== 8 || Number(backfill.rows[0].back_height_ft) !== 4
  || Number(backfill.rows[0].monthly_price) !== 150000
) throw new Error(`shelter backfill: ${JSON.stringify(backfill.rows[0])}`);
ok("0007 copies panel sizes and the full-branding package price onto the shelter");

const priced = await as("authenticated", SALES, `insert into public.bus_shelters (name, district, front_width_ft, front_height_ft, side_width_ft, side_height_ft, back_width_ft, back_height_ft, monthly_price) values ('Priced stop', 'South Goa', 6, 3, 2, 4, 6, 3, 150000) returning id, monthly_price`);
await expectFail("a display face needs both width and height", () =>
  as("authenticated", SALES, `update public.bus_shelters set front_width_ft = 5, front_height_ft = null where id = $1`, [priced.rows[0].id]), /check constraint|bus_shelters_front_size/);
const anonPrice = await as("anon", null, `update public.bus_shelters set monthly_price = 1 where id = $1 returning id`, [priced.rows[0].id]).catch((e) => e);
if (!(anonPrice instanceof Error) && anonPrice.rows.length) throw new Error("anon changed a shelter price");
const stillPriced = await db.query(`select monthly_price from public.bus_shelters where id = $1`, [priced.rows[0].id]);
if (Number(stillPriced.rows[0].monthly_price) !== 150000) throw new Error("anon price update leaked");
const shelterEnq = await as("anon", null,
  `select public.submit_enquiry('Stop Co', 'Neha', '9876500001', 'n@s.co', null, null, null, '', null, null, null, array[$1::uuid]) as code`,
  [priced.rows[0].id]);
const shelterLine = await db.query(`select label, monthly_rate, panel_id, package_id from public.enquiry_shelter_items i join public.enquiries e on e.id = i.enquiry_id where e.code = $1`, [shelterEnq.rows[0].code]);
if (shelterLine.rows.length !== 1 || shelterLine.rows[0].label !== "Bus stop advertising" || Number(shelterLine.rows[0].monthly_rate) !== 150000 || shelterLine.rows[0].panel_id || shelterLine.rows[0].package_id) {
  throw new Error(`shelter enquiry line: ${JSON.stringify(shelterLine.rows[0])}`);
}
ok("a bus stop can be enquired as one package at the shelter price");

console.log(process.exitCode ? "\nSOME CHECKS FAILED" : "\nALL CHECKS PASSED");
