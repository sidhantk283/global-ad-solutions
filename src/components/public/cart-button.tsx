"use client";

import Link from "next/link";
import { Check, Plus, ShoppingBag } from "lucide-react";
import { clsx } from "clsx";
import { buttonClass } from "@/components/ui/button";
import { cartLinkLabel } from "@/lib/cart";
import { useEnquiryCart, type CartItem } from "./enquiry-cart";

export function AddToEnquiryButton({ item, size = "md", block }: { item: CartItem; size?: "sm" | "md" | "lg"; block?: boolean }) {
  const { has, toggle } = useEnquiryCart();
  const selected = has(item.id);
  return (
    <button
      type="button"
      onClick={() => toggle(item)}
      aria-pressed={selected}
      className={buttonClass(selected ? "primary" : "outline", size, clsx(block && "w-full"))}
    >
      {selected ? <Check className="size-4" /> : <Plus className="size-4" />}
      {selected ? "Added to enquiry" : "Add to enquiry"}
    </button>
  );
}

export function CartLink() {
  const { items } = useEnquiryCart();
  return (
    <Link href="/enquiry" aria-label={cartLinkLabel(items.length)} className={buttonClass("gold", "sm", "relative")}>
      <ShoppingBag className="size-4" />
      <span className="hidden sm:inline">Enquiry</span>
      {items.length > 0 ? (
        <span aria-hidden className="absolute -top-2 -right-2 grid size-5 place-items-center rounded-full bg-navy-950 text-[10px] text-white">
          {items.length}
        </span>
      ) : null}
    </Link>
  );
}
