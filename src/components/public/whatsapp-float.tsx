"use client";

import { MessageCircle } from "lucide-react";
import { BRAND } from "@/lib/brand";
import { buildEnquiryMessage, whatsappLink } from "@/lib/whatsapp";
import { useEnquiryCart } from "./enquiry-cart";
import { useSelectionBarVisible } from "./selection-bar";

export function WhatsAppFloat({ number }: { number: string }) {
  const { items } = useEnquiryCart();
  const barVisible = useSelectionBarVisible();
  if (!number) return null;

  const text =
    items.length > 0
      ? buildEnquiryMessage({
          sites: items.map((i) => ({ ...i, location: i.location })),
        })
      : `Hello ${BRAND.name}, I'd like to know more about your outdoor advertising availability in Goa.`;

  return (
    <a
      href={whatsappLink(number, text)}
      target="_blank"
      rel="noopener noreferrer"
      aria-label="Enquire on WhatsApp"
      className={`fixed right-5 z-50 flex ${barVisible ? "bottom-28 sm:bottom-24" : "bottom-5"} items-center gap-2 rounded-full bg-[#25D366] px-4 py-3 text-sm font-semibold text-white shadow-lg shadow-black/20 transition hover:scale-105`}
    >
      <MessageCircle className="size-5" />
      <span className="hidden sm:inline">{items.length > 0 ? `WhatsApp ${items.length} space${items.length > 1 ? "s" : ""}` : "WhatsApp us"}</span>
    </a>
  );
}
