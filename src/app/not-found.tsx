import Link from "next/link";

export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-navy-950 px-6 text-center text-white">
      <div className="max-w-md">
        <p className="eyebrow">404</p>
        <h1 className="mt-3 font-display text-3xl">This page isn&apos;t on the map</h1>
        <p className="mt-4 text-navy-200">The hoarding or page you were looking for may have been moved or removed.</p>
        <div className="mt-8 flex justify-center gap-3">
          <Link href="/hoardings" className="rounded-md bg-gold-600 px-5 py-2.5 font-medium text-white hover:bg-gold-700">
            Explore hoardings
          </Link>
          <Link href="/" className="rounded-md border border-white/20 px-5 py-2.5 font-medium hover:bg-white/10">
            Home
          </Link>
        </div>
      </div>
    </main>
  );
}
