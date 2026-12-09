"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { STAFF_ROLES, type StaffRole } from "@/lib/types";
import { setStaffRole } from "../settings/actions";

export function RoleSelect({ userId, role, self }: { userId: string; role: StaffRole | null; self: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <select
      aria-label="Role"
      className="input w-40"
      value={role ?? ""}
      disabled={pending || self}
      onChange={(e) =>
        startTransition(async () => {
          const res = await setStaffRole(userId, (e.target.value || null) as StaffRole | null);
          if (!res.ok) alert(res.error);
          router.refresh();
        })
      }
    >
      <option value="">No access</option>
      {STAFF_ROLES.map((r) => (
        <option key={r} value={r} className="capitalize">{r}</option>
      ))}
    </select>
  );
}
