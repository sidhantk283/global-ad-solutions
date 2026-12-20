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
    <main className="grid min-h-dvh w-full overflow-x-hidden lg:grid-cols-2">
      <div className="relative hidden min-w-0 flex-col justify-between overflow-hidden bg-navy-950 p-10 text-white lg:flex xl:p-12">
        <div aria-hidden className="pointer-events-none absolute top-0 left-0 h-24 w-40 origin-top-left -translate-x-12 -translate-y-8 rotate-[-38deg] bg-gold-500" />
        <LogoImage light className="relative h-12 w-auto max-w-[min(100%,16rem)]" priority />
        <div className="relative max-w-md">
          <p className="eyebrow text-gold-500">Staff console</p>
          <p className="mt-4 font-display text-3xl leading-tight xl:text-4xl">Inventory, clients, bookings and pitch decks — in one place.</p>
        </div>
        <p className="relative text-xs text-navy-400">Authorised staff only.</p>
      </div>
      <div className="flex min-w-0 items-center justify-center px-6 py-16 sm:px-10">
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
