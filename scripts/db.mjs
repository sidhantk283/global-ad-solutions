// Supabase database helper. Reads SUPABASE_DB_URL from .env.local.
//   node scripts/db.mjs migrate          apply new files in supabase/migrations (tracked)
//   node scripts/db.mjs check            verify tables, RLS, bucket and functions
//   node scripts/db.mjs admin <email>    give an existing auth user the admin role
import { existsSync, readFileSync, readdirSync } from "node:fs";
import { join } from "node:path";
import pg from "pg";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const url = process.env.SUPABASE_DB_URL;
if (!url) {
  console.error("SUPABASE_DB_URL is not set in .env.local (Supabase → Connect → Session pooler).");
  process.exit(1);
}

const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
const [command, arg] = process.argv.slice(2);
const MIGRATIONS = "supabase/migrations";

async function migrate() {
  await client.query(`
    create schema if not exists app_private;
    revoke all on schema app_private from public, anon, authenticated;
    create table if not exists app_private.migrations (name text primary key, applied_at timestamptz not null default now());
  `);
  const applied = new Set((await client.query("select name from app_private.migrations")).rows.map((r) => r.name));

  if (!applied.size) {
    const { rows } = await client.query("select to_regclass('public.hoardings') is not null as exists");
    if (rows[0].exists) {
      console.log("Schema already present (applied manually) — recording 0001_init.sql as applied.");
      await client.query("insert into app_private.migrations (name) values ('0001_init.sql') on conflict do nothing");
      applied.add("0001_init.sql");
    }
  }

  const files = readdirSync(MIGRATIONS).filter((f) => f.endsWith(".sql")).sort();
  let count = 0;
  for (const file of files) {
    if (applied.has(file)) continue;
    process.stdout.write(`Applying ${file} … `);
    try {
      await client.query("begin");
      await client.query(readFileSync(join(MIGRATIONS, file), "utf8"));
      await client.query("insert into app_private.migrations (name) values ($1)", [file]);
      await client.query("commit");
      console.log("done");
      count++;
    } catch (err) {
      await client.query("rollback");
      console.log("FAILED");
      throw err;
    }
  }
  console.log(count ? `Applied ${count} migration(s).` : "Database is up to date.");
}

async function check() {
  const tables = ["profiles", "app_settings", "hoardings", "hoarding_photos", "clients", "enquiries", "enquiry_hoardings",
    "bookings", "booking_hoardings", "pitch_proposals", "proposal_items", "bus_shelters", "shelter_panels", "shelter_packages",
    "shelter_package_panels", "bus_shelter_photos", "enquiry_shelter_items"];
  const { rows } = await client.query(
    `select c.relname, c.relrowsecurity from pg_class c join pg_namespace n on n.oid = c.relnamespace
     where n.nspname = 'public' and c.relkind = 'r' and c.relname = any($1)`, [tables]);
  let ok = true;
  for (const t of tables) {
    const row = rows.find((r) => r.relname === t);
    const status = !row ? "MISSING" : row.relrowsecurity ? "ok (RLS on)" : "RLS OFF";
    if (status !== "ok (RLS on)") ok = false;
    console.log(`  ${t.padEnd(18)} ${status}`);
  }
  const bucket = await client.query("select public from storage.buckets where id = 'hoarding-photos'");
  console.log(`  bucket hoarding-photos ${bucket.rows.length ? "ok" : "MISSING"}`);
  if (!bucket.rows.length) ok = false;
  const fns = await client.query(
    `select proname from pg_proc where pronamespace = 'public'::regnamespace and proname = any($1)`,
    [["submit_enquiry", "create_booking", "hoarding_booked_windows", "sync_hoarding_statuses", "refresh_hoarding_statuses", "shelter_is_public"]]);
  console.log(`  functions          ${fns.rows.length}/6`);
  if (fns.rows.length !== 6) ok = false;
  const enquiryFns = await client.query("select count(*)::int as n from pg_proc where pronamespace = 'public'::regnamespace and proname = 'submit_enquiry'");
  if (enquiryFns.rows[0].n !== 1) {
    console.log(`  submit_enquiry     ${enquiryFns.rows[0].n} versions (expected 1)`);
    ok = false;
  }
  const staff = await client.query("select email, role from public.profiles order by created_at");
  console.log(`  staff              ${staff.rows.map((r) => `${r.email} (${r.role ?? "no access"})`).join(", ") || "none yet"}`);
  console.log(ok ? "All checks passed." : "Some checks failed.");
  if (!ok) process.exitCode = 1;
}

async function admin(email) {
  if (!email) throw new Error("Usage: node scripts/db.mjs admin <email>");
  const { rowCount } = await client.query("update public.profiles set role = 'admin' where lower(email) = lower($1)", [email]);
  if (!rowCount) throw new Error(`No user ${email}. Create it in Supabase → Authentication → Users first.`);
  console.log(`${email} is now an admin.`);
}

try {
  await client.connect();
  if (command === "migrate") await migrate();
  else if (command === "check") await check();
  else if (command === "admin") await admin(arg);
  else console.log("Commands: migrate | check | admin <email>");
} catch (err) {
  console.error("Error:", err.message);
  process.exitCode = 1;
} finally {
  await client.end().catch(() => {});
}
