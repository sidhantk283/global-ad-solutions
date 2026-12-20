import type { CartItem } from "@/components/public/enquiry-cart";
import { formatNumber } from "@/lib/format";
import { effectiveMonthlyRate } from "@/lib/pricing";
import type { AppSettings, HoardingWithPhotos } from "@/lib/types";

export function locationLabel(h: Pick<HoardingWithPhotos, "area" | "district" | "road">) {
  return [h.area, h.district].filter(Boolean).join(", ") || h.road || "Goa";
}

export function primaryPhoto(h: Pick<HoardingWithPhotos, "hoarding_photos">) {
  return h.hoarding_photos?.[0]?.url;
}

export function toCartItem(h: HoardingWithPhotos, settings: AppSettings): CartItem {
  return {
    id: h.id,
    kind: "hoarding",
    code: h.code,
    name: h.name,
    location: locationLabel(h),
    width_ft: h.width_ft,
    height_ft: h.height_ft,
    area_sqft: h.area_sqft,
    monthlyRate: effectiveMonthlyRate(h, settings),
    oneTimeCharges: h.other_charges ?? undefined,
    status: h.status,
    photo: primaryPhoto(h),
  };
}

/** Second photo for media plans: a night view when one exists, otherwise the next photo. */
export function secondaryPhoto(h: Pick<HoardingWithPhotos, "hoarding_photos">) {
  const [, ...rest] = h.hoarding_photos ?? [];
  return (rest.find((p) => p.kind === "night") ?? rest[0])?.url;
}

export function lightingLabel(h: Pick<HoardingWithPhotos, "illumination" | "lighting_timings">) {
  return [h.illumination, h.lighting_timings].filter(Boolean).join(" · ");
}

/** Extra site facts printed under the map in media plans. */
export function siteNotes(
  h: Pick<HoardingWithPhotos, "facing" | "visibility_notes" | "landmarks" | "other_charges" | "other_charges_note">,
) {
  return [
    h.facing && `Traffic direction: ${h.facing}`,
    h.visibility_notes,
    h.landmarks && `Landmarks: ${h.landmarks}`,
    h.other_charges ? `Other charges: Rs. ${formatNumber(h.other_charges)} one-time${h.other_charges_note ? ` (${h.other_charges_note})` : ""}` : "",
  ].filter(Boolean) as string[];
}

export function googleMapsUrl(h: Pick<HoardingWithPhotos, "maps_url" | "lat" | "lng">) {
  if (h.maps_url) return h.maps_url;
  if (h.lat != null && h.lng != null) return `https://www.google.com/maps/search/?api=1&query=${h.lat},${h.lng}`;
  return null;
}
