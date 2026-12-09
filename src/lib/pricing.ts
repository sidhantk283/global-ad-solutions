import type { AppSettings, Hoarding } from "@/lib/types";

type PricingSettings = Pick<AppSettings, "default_gst_percent" | "global_discount_percent">;
type PricedHoarding = Pick<Hoarding, "monthly_price" | "discount_percent" | "campaign_price" | "gst_percent">;

/** Effective monthly rate: campaign price wins, else list price minus hoarding or global discount. */
export function effectiveMonthlyRate(h: PricedHoarding, settings: PricingSettings) {
  // A campaign price of 0 means "not set" (staff type 0 to clear it), never a free site.
  if (h.campaign_price != null && Number(h.campaign_price) > 0) return Number(h.campaign_price);
  const discount = h.discount_percent ?? settings.global_discount_percent ?? 0;
  return Math.round(Number(h.monthly_price) * (1 - Number(discount) / 100) * 100) / 100;
}

export function hasDiscount(h: PricedHoarding, settings: PricingSettings) {
  return effectiveMonthlyRate(h, settings) < Number(h.monthly_price);
}

export function gstPercent(h: Pick<Hoarding, "gst_percent">, settings: PricingSettings) {
  return Number(h.gst_percent ?? settings.default_gst_percent ?? 0);
}

/** Inclusive day count between two ISO dates. Must match create_booking() in SQL. */
export function campaignDays(start: string, end: string) {
  const ms = new Date(`${end}T00:00:00Z`).getTime() - new Date(`${start}T00:00:00Z`).getTime();
  return Math.max(0, Math.round(ms / 86_400_000) + 1);
}

/** Billing months are pro-rata on a 30-day month. */
export function campaignMonths(start: string, end: string) {
  return campaignDays(start, end) / 30;
}

export interface EstimateLine {
  monthlyRate: number;
  gstPercent: number;
}

export function estimateCampaign(lines: EstimateLine[], start: string, end: string) {
  const months = campaignMonths(start, end);
  let subtotal = 0;
  let gst = 0;
  const amounts = lines.map((l) => {
    const amount = Math.round(l.monthlyRate * months * 100) / 100;
    subtotal += amount;
    gst += (amount * l.gstPercent) / 100;
    return amount;
  });
  gst = Math.round(gst * 100) / 100;
  return { days: campaignDays(start, end), months, amounts, subtotal, gst, total: subtotal + gst };
}

export function rangesOverlap(aStart: string, aEnd: string, bStart: string, bEnd: string) {
  return aStart <= bEnd && bStart <= aEnd;
}
