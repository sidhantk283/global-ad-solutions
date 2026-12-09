"use client";

import { useRouter } from "next/navigation";
import { useTransition } from "react";
import { Button } from "@/components/ui/button";
import type { ActionResult } from "@/lib/types";

/** Button that runs a server action, optionally confirms first, then refreshes or redirects. */
export function ActionButton({
  action,
  confirmText,
  redirectTo,
  children,
  variant = "outline",
  size = "md",
}: {
  action: () => Promise<ActionResult<unknown>>;
  confirmText?: string;
  redirectTo?: string;
  children: React.ReactNode;
  variant?: "primary" | "gold" | "outline" | "ghost" | "danger";
  size?: "sm" | "md" | "lg";
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  return (
    <Button
      type="button"
      variant={variant}
      size={size}
      disabled={pending}
      onClick={() => {
        if (confirmText && !confirm(confirmText)) return;
        startTransition(async () => {
          const res = await action();
          if (!res.ok) {
            alert(res.error);
            return;
          }
          if (redirectTo) router.push(redirectTo);
          else router.refresh();
        });
      }}
    >
      {pending ? "Working…" : children}
    </Button>
  );
}
