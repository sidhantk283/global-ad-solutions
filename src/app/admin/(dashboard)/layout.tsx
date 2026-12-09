import type { Metadata } from "next";
import { AdminSidebar } from "@/components/admin/sidebar";
import { SetupNotice } from "@/components/setup-notice";
import { requireStaff } from "@/lib/auth";
import { isSupabaseConfigured } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";

export const metadata: Metadata = {
  title: { default: "Staff console", template: "%s · GAS Console" },
  robots: { index: false, follow: false },
};

export default async function AdminLayout({ children }: { children: React.ReactNode }) {
  if (!isSupabaseConfigured) return <SetupNotice />;
  const session = await requireStaff();
  const supabase = await createClient();
  const { count } = await supabase.from("enquiries").select("id", { count: "exact", head: true }).eq("status", "new");

  return (
    <div className="min-h-screen bg-navy-50/50 lg:flex">
      <AdminSidebar name={session.profile.full_name || session.email} role={session.role} newEnquiries={count ?? 0} />
      <div className="min-w-0 flex-1">
        <div className="mx-auto max-w-7xl px-4 py-8 sm:px-8">{children}</div>
      </div>
    </div>
  );
}
