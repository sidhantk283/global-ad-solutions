import type { Hoarding, PermissionStatus } from "@/lib/types";

export const PERMISSION_LABELS: Record<PermissionStatus, string> = {
  not_recorded: "Not recorded",
  applied: "Applied for",
  approved: "Approved",
  not_required: "Not required",
};

/** Days before expiry at which staff start seeing renewal warnings. */
export const PERMISSION_WARNING_DAYS = 60;

type PermissionFields = Pick<Hoarding, "permission_status" | "permission_number" | "permission_expiry" | "permission_verified_at">;

export type PermissionState = "missing" | "applied" | "not_required" | "valid" | "expiring" | "expired";

function addDays(iso: string, days: number) {
  const d = new Date(`${iso}T00:00:00Z`);
  d.setUTCDate(d.getUTCDate() + days);
  return d.toISOString().slice(0, 10);
}

export function permissionState(h: PermissionFields, today: string): PermissionState {
  if (h.permission_status === "not_required") return "not_required";
  if (h.permission_status === "applied") return "applied";
  if (h.permission_status !== "approved") return "missing";
  if (!h.permission_expiry) return "valid";
  if (h.permission_expiry < today) return "expired";
  if (h.permission_expiry <= addDays(today, PERMISSION_WARNING_DAYS)) return "expiring";
  return "valid";
}

/** "Verified" may only be shown when an admin checked an approved, unexpired permission. */
export function isPermissionVerified(h: PermissionFields, today: string) {
  const state = permissionState(h, today);
  return Boolean(h.permission_verified_at && h.permission_number.trim() && (state === "valid" || state === "expiring"));
}

export const PERMISSION_STATE_META: Record<PermissionState, { label: string; badge: string }> = {
  missing: { label: "Not recorded", badge: "bg-slate-100 text-slate-700 ring-slate-500/20" },
  applied: { label: "Applied for", badge: "bg-sky-50 text-sky-700 ring-sky-600/20" },
  not_required: { label: "Not required", badge: "bg-slate-100 text-slate-700 ring-slate-500/20" },
  valid: { label: "Approved", badge: "bg-emerald-50 text-emerald-700 ring-emerald-600/20" },
  expiring: { label: "Expiring soon", badge: "bg-amber-50 text-amber-800 ring-amber-600/20" },
  expired: { label: "Expired", badge: "bg-rose-50 text-rose-700 ring-rose-600/20" },
};
