"use client";

export default function Error({ error, reset }: { error: Error & { digest?: string }; reset: () => void }) {
  return (
    <main className="grid min-h-[60vh] place-items-center px-6 text-center">
      <div className="max-w-md">
        <p className="eyebrow">Something went wrong</p>
        <h1 className="mt-3 font-display text-3xl text-navy-900">We couldn&apos;t load this page</h1>
        <p className="mt-4 text-sm text-navy-500">
          Please try again. If the problem continues, check the Supabase connection settings.
          {error.digest ? ` (ref ${error.digest})` : null}
        </p>
        <button
          type="button"
          onClick={reset}
          className="mt-6 rounded-md bg-navy-900 px-5 py-2.5 font-medium text-white hover:bg-navy-800"
        >
          Try again
        </button>
      </div>
    </main>
  );
}
