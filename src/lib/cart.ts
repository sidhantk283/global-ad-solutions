import type { CartItem } from "@/components/public/enquiry-cart";

/** Replace saved cart entries with current inventory data; drop sites that are no longer published. */
export function syncCartItems(items: CartItem[], current: Record<string, CartItem>) {
  return items.flatMap((item) => (current[item.id] ? [current[item.id]] : []));
}

export function isShelterItem(item: Pick<CartItem, "kind">) {
  return item.kind === "shelter_panel" || item.kind === "shelter_package";
}

export function cartLinkLabel(count: number) {
  if (count === 0) return "Enquiry";
  return `Enquiry, ${count} advertising space${count === 1 ? "" : "s"} selected`;
}

/** Splits the basket into the id lists `submit_enquiry` expects. */
export function enquiryItemIds(items: CartItem[]) {
  return {
    hoarding_ids: items.filter((i) => !isShelterItem(i)).map((i) => i.id),
    panel_ids: items.filter((i) => i.kind === "shelter_panel").map((i) => i.id),
    package_ids: items.filter((i) => i.kind === "shelter_package").map((i) => i.id),
  };
}

export interface CartTotals {
  hoardingsMonthly: number;
  sheltersMonthly: number;
  monthly: number;
  oneTime: number;
  hoardingCount: number;
  shelterCount: number;
}

export function cartTotals(items: CartItem[]): CartTotals {
  const shelters = items.filter(isShelterItem);
  const hoardings = items.filter((i) => !isShelterItem(i));
  const sum = (list: CartItem[]) => list.reduce((s, i) => s + i.monthlyRate, 0);
  return {
    hoardingsMonthly: sum(hoardings),
    sheltersMonthly: sum(shelters),
    monthly: sum(items),
    oneTime: items.reduce((s, i) => s + (i.oneTimeCharges ?? 0), 0),
    hoardingCount: hoardings.length,
    shelterCount: shelters.length,
  };
}
