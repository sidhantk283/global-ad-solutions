import type { CartItem } from "@/components/public/enquiry-cart";

/** Replace saved cart entries with current inventory data; drop sites that are no longer published. */
export function syncCartItems(items: CartItem[], current: Record<string, CartItem>) {
  return items.flatMap((item) => (current[item.id] ? [current[item.id]] : []));
}

export function cartLinkLabel(count: number) {
  if (count === 0) return "Enquiry";
  return `Enquiry, ${count} hoarding${count === 1 ? "" : "s"} selected`;
}
