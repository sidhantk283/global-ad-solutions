"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { setHoardingStatus } from "@/app/admin/(dashboard)/hoardings/actions";
import { HOARDING_STATUS_META } from "@/lib/status";
import { HOARDING_STATUSES, type HoardingStatus } from "@/lib/types";

export function StatusSelect({ id, status, disabled }: { id: string; status: HoardingStatus; disabled?: boolean }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <select
      aria-label="Availability status"
      value={status}
      disabled={disabled || pending}
      onChange={(e) =>
        startTransition(async () => {
          const res = await setHoardingStatus(id, e.target.value as HoardingStatus);
          if (!res.ok) alert(res.error);
          router.refresh();
        })
      }
      className="rounded-md border border-navy-200 bg-white px-2 py-1 text-xs font-medium"
      style={{ color: HOARDING_STATUS_META[status].color }}
    >
      {HOARDING_STATUSES.map((s) => (
        <option key={s} value={s}>
          {HOARDING_STATUS_META[s].label}
        </option>
      ))}
    </select>
  );
}
