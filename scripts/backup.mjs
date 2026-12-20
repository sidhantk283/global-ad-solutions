// Read-only backup of the live database and photo storage. Reads SUPABASE_DB_URL from .env.local.
//   npm run backup                 → backups/<date-time>/
//   npm run backup -- D:\backups   → D:\backups\<date-time>/
// Writes every public table as JSON, sequences, migration history, the storage object list and all
// stored files. Contains client data — keep the folder private.
import { existsSync, mkdirSync, writeFileSync } from "node:fs";
import { dirname, join, resolve } from "node:path";
import pg from "pg";

if (existsSync(".env.local")) process.loadEnvFile(".env.local");
const url = process.env.SUPABASE_DB_URL;
if (!url) {
  console.error("SUPABASE_DB_URL is not set in .env.local (Supabase → Connect → Session pooler).");
  process.exit(1);
}

const stamp = new Date().toISOString().slice(0, 16).replace(/[:T]/g, "-");
const out = resolve(process.argv[2] ?? "backups", stamp);
mkdirSync(join(out, "db"), { recursive: true });

const client = new pg.Client({ connectionString: url, ssl: { rejectUnauthorized: false } });
await client.connect();
const summary = { tables: {}, files: 0, failedFiles: [] };
let objects = [];
let storageBase = process.env.NEXT_PUBLIC_SUPABASE_URL ? `${process.env.NEXT_PUBLIC_SUPABASE_URL}/storage/v1/object/public` : null;

try {
  await client.query("begin read only");
  const tables = (await client.query("select tablename from pg_tables where schemaname = 'public' order by 1")).rows;
  for (const { tablename } of tables) {
    const { rows } = await client.query(`select * from public."${tablename}"`);
    writeFileSync(join(out, "db", `${tablename}.json`), JSON.stringify(rows, null, 2));
    summary.tables[tablename] = rows.length;
    if (tablename === "hoarding_photos" && rows[0]?.url && !storageBase) {
      storageBase = `${new URL(rows[0].url).origin}/storage/v1/object/public`;
    }
  }
  const seqs = (await client.query("select sequencename, last_value from pg_sequences where schemaname = 'public'")).rows;
  writeFileSync(join(out, "db", "_sequences.json"), JSON.stringify(seqs, null, 2));
  const migrations = await client.query("select * from app_private.migrations order by name").catch(() => ({ rows: [] }));
  writeFileSync(join(out, "db", "_migrations.json"), JSON.stringify(migrations.rows, null, 2));
  objects = (await client.query("select bucket_id, name, metadata, created_at from storage.objects order by bucket_id, name")).rows;
  writeFileSync(join(out, "db", "_storage_objects.json"), JSON.stringify(objects, null, 2));
  await client.query("rollback");
} finally {
  await client.end().catch(() => {});
}

// Public buckets only; private buckets (documents) need a signed-in download and are listed above.
const buckets = [...new Set(objects.map((o) => o.bucket_id))];
for (const o of objects) {
  if (!storageBase) break;
  try {
    const res = await fetch(`${storageBase}/${o.bucket_id}/${o.name}`);
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const file = join(out, "storage", o.bucket_id, o.name);
    mkdirSync(dirname(file), { recursive: true });
    writeFileSync(file, Buffer.from(await res.arrayBuffer()));
    summary.files++;
  } catch (err) {
    summary.failedFiles.push(`${o.bucket_id}/${o.name}: ${err.message}`);
  }
}

writeFileSync(join(out, "summary.json"), JSON.stringify({ createdAt: new Date().toISOString(), buckets, ...summary }, null, 2));
console.log(`Backup written to ${out}`);
for (const [t, n] of Object.entries(summary.tables)) console.log(`  ${t.padEnd(20)} ${n} rows`);
console.log(`  storage files        ${summary.files}/${objects.length}`);
if (summary.failedFiles.length) {
  console.log(`  ${summary.failedFiles.length} file(s) could not be downloaded — see summary.json`);
  process.exitCode = 1;
}
