"use client";

import { useState } from "react";
import { CheckCheck, X } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import { MAX_ENQUIRY_ITEMS } from "@/lib/cart";
import { useEnquiryCart, type CartItem } from "./enquiry-cart";

export function SelectAllButton({ items, label }: { items: CartItem[]; label: string }) {
  const { has, addMany } = useEnquiryCart();
  const [note, setNote] = useState<string | null>(null);
  const missing = items.filter((i) => !has(i.id));
  const allSelected = items.length > 0 && missing.length === 0;

  function onClick() {
    const added = addMany(missing);
    setNote(added < missing.length ? `Added ${added}. An enquiry can hold up to ${MAX_ENQUIRY_ITEMS} spaces.` : null);
  }

  return (
    <span className="inline-flex flex-wrap items-center gap-2">
      <button type="button" onClick={onClick} disabled={items.length === 0 || allSelected} className={buttonClass("outline", "sm")}>
        <CheckCheck className="size-4" /> {allSelected ? "All selected" : label}
      </button>
      {note ? <span role="status" className="text-xs text-amber-700">{note}</span> : null}
    </span>
  );
}

export function ClearSelectionButton({ className }: { className?: string }) {
  const { items, clear } = useEnquiryCart();
  if (!items.length) return null;
  return (
    <button
      type="button"
      onClick={() => {
        if (confirm(`Remove all ${items.length} selected advertising space${items.length === 1 ? "" : "s"}?`)) clear();
      }}
      className={buttonClass("ghost", "sm", className)}
    >
      <X className="size-4" /> Clear selection
    </button>
  );
}
