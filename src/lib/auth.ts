import "server-only";
import { redirect } from "next/navigation";
import { createClient } from "@/lib/supabase/server";
import type { Profile, StaffRole } from "@/lib/types";

export interface StaffSession {
  userId: string;
  email: string;
  profile: Profile;
  role: StaffRole;
  canEdit: boolean;
  isAdmin: boolean;
}

export async function getStaffSession(): Promise<StaffSession | null> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) return null;

  const { data: profile } = await supabase.from("profiles").select("*").eq("id", user.id).maybeSingle<Profile>();
  if (!profile?.role) return null;

  return {
    userId: user.id,
    email: user.email ?? "",
    profile,
    role: profile.role,
    canEdit: profile.role === "admin" || profile.role === "sales",
    isAdmin: profile.role === "admin",
  };
}

/** For pages: redirects to login (or the no-access screen) when not staff. */
export async function requireStaff(): Promise<StaffSession> {
  const supabase = await createClient();
  const {
    data: { user },
  } = await supabase.auth.getUser();
  if (!user) redirect("/admin/login");
  const session = await getStaffSession();
  if (!session) redirect("/admin/login?error=no-access");
  return session;
}

/** For server actions / route handlers: throws instead of redirecting. */
export async function assertCanEdit() {
  const session = await getStaffSession();
  if (!session?.canEdit) throw new Error("You do not have permission to make changes.");
  return session;
}

export async function assertAdmin() {
  const session = await getStaffSession();
  if (!session?.isAdmin) throw new Error("Only administrators can do this.");
  return session;
}
