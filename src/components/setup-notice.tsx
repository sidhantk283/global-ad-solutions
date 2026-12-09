export function SetupNotice() {
  return (
    <main className="grid min-h-screen place-items-center bg-navy-950 px-6 text-center text-white">
      <div className="max-w-xl">
        <p className="eyebrow">Setup required</p>
        <h1 className="mt-3 font-display text-3xl">Connect Supabase to get started</h1>
        <p className="mt-4 text-navy-200">
          In <code className="text-gold-500">.env.local</code>, set a real{" "}
          <code className="text-gold-500">NEXT_PUBLIC_SUPABASE_ANON_KEY</code> from Supabase → Project Settings → API
          (not the placeholder). Then run <code className="text-gold-500">npm run db:migrate</code> (needs{" "}
          <code className="text-gold-500">SUPABASE_DB_URL</code>) or paste{" "}
          <code className="text-gold-500">supabase/migrations/0001_init.sql</code> in the SQL editor. Restart{" "}
          <code className="text-gold-500">npm run dev</code>. See README.md.
        </p>
      </div>
    </main>
  );
}
