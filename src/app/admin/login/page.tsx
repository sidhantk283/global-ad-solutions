import type { Metadata } from "next";
import { LogoImage } from "@/components/brand/logo";
import { SetupNotice } from "@/components/setup-notice";
import { isSupabaseConfigured } from "@/lib/env";
import { LoginForm } from "./login-form";

export const metadata: Metadata = { title: "Staff login", robots: { index: false } };

export default async function LoginPage({ searchParams }: PageProps<"/admin/login">) {
  if (!isSupabaseConfigured) return <SetupNotice />;
  const sp = await searchParams;
  const next = typeof sp.next === "string" && sp.next.startsWith("/admin") ? sp.next : "/admin";
  const noAccess = sp.error === "no-access";

  return (
    <main className="grid min-h-screen lg:grid-cols-2">
      <div className="relative hidden flex-col justify-between overflow-hidden bg-navy-950 p-12 text-white lg:flex">
        <div aria-hidden className="pointer-events-none absolute top-0 left-0 h-24 w-40 origin-top-left -translate-x-12 -translate-y-8 rotate-[-38deg] bg-gold-500" />
        <LogoImage light className="h-14" priority />
        <div>
          <p className="eyebrow text-gold-500">Staff console</p>
          <p className="mt-4 max-w-md font-display text-4xl leading-tight">Inventory, clients, bookings and pitch decks — in one place.</p>
        </div>
        <p className="text-xs text-navy-400">Authorised staff only.</p>
      </div>
      <div className="flex items-center justify-center px-6 py-16">
        <div className="w-full max-w-sm">
          <h1 className="font-display text-3xl font-semibold">Sign in</h1>
          <p className="mt-2 text-sm text-navy-500">Use the staff account created for you in Supabase.</p>
          <div className="mt-8">
            <LoginForm next={next} noAccess={noAccess} />
          </div>
        </div>
      </div>
    </main>
  );
}
