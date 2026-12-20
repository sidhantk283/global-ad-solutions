"use client";

import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { cartTotals } from "@/lib/cart";
import { formatINR } from "@/lib/format";
import { useEnquiryCart } from "./enquiry-cart";
import { ClearSelectionButton } from "./selection-controls";

/** The WhatsApp float uses this to sit above the bar instead of covering it. */
export function useSelectionBarVisible() {
  const { items, loaded } = useEnquiryCart();
  const pathname = usePathname();
  return loaded && items.length > 0 && pathname !== "/enquiry";
}

export function SelectionBar() {
  const { items } = useEnquiryCart();
  const visible = useSelectionBarVisible();
  if (!visible) return null;
  const t = cartTotals(items);

  return (
    <>
      <div aria-hidden className="h-24 bg-navy-950 sm:h-20" />
      <div className="fixed inset-x-0 bottom-0 z-40 border-t border-navy-100 bg-white/95 shadow-[0_-8px_24px_rgba(0,0,0,0.08)] backdrop-blur">
        <div className="container-page flex flex-wrap items-center gap-x-6 gap-y-2 py-3">
          <div className="min-w-0 text-sm">
            <p className="font-semibold text-navy-950">
              {`${items.length} space${items.length === 1 ? "" : "s"} selected`}
              <span className="ml-2 font-display text-base">{formatINR(t.monthly)}<span className="text-xs font-normal text-navy-500"> /month</span></span>
            </p>
            <p className="text-xs text-navy-500">
              {t.hoardingCount ? `Hoardings (${t.hoardingCount}) ${formatINR(t.hoardingsMonthly)}` : ""}
              {t.hoardingCount && t.shelterCount ? " · " : ""}
              {t.shelterCount ? `Bus shelters (${t.shelterCount}) ${formatINR(t.sheltersMonthly)}` : ""}
              {t.oneTime ? ` · ${formatINR(t.oneTime)} one-time` : ""}
            </p>
          </div>
          <div className="ml-auto flex items-center gap-1">
            <ClearSelectionButton className="hidden sm:inline-flex" />
            <Link href="/enquiry" className={buttonClass("gold", "sm")}>
              Review enquiry <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </div>
    </>
  );
}
