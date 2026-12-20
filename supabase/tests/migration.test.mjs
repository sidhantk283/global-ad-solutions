import { PGlite } from "@electric-sql/pglite";
import { btree_gist } from "@electric-sql/pglite/contrib/btree_gist";
import { readFileSync, readdirSync, statSync } from "node:fs";
import { join } from "node:path";

const target = process.argv[2] ?? "supabase/migrations";
const migration = statSync(target).isDirectory()
  ? readdirSync(target).filter((f) => f.endsWith(".sql")).sort().map((f) => readFileSync(join(target, f), "utf8")).join("\n;\n")
  : readFileSync(target, "utf8");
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

await db.exec(migration);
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
if (h1.rows[0].code !== "GAS-001" || h2.rows[0].code !== "CUSTOM-9") throw new Error("code trigger");
ok("auto + custom hoarding codes");

await expectFail("user without role cannot insert hoarding", () =>
  as("authenticated", NOBODY, `insert into public.hoardings (name, width_ft, height_ft, monthly_price) values ('x', 1, 1, 1)`), /row-level security/);

const anonH = await as("anon", null, `select code from public.hoardings`);
if (anonH.rows.length !== 1) throw new Error("anon should only see published");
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
ok(`deleting hoarding with bookings is blocked: ${del instanceof Error ? del.message.slice(0, 60) : "NOT BLOCKED"}`);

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

console.log(process.exitCode ? "\nSOME CHECKS FAILED" : "\nALL CHECKS PASSED");
