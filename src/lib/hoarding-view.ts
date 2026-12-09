import type { CartItem } from "@/components/public/enquiry-cart";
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
    code: h.code,
    name: h.name,
    location: locationLabel(h),
    width_ft: h.width_ft,
    height_ft: h.height_ft,
    area_sqft: h.area_sqft,
    monthlyRate: effectiveMonthlyRate(h, settings),
    photo: primaryPhoto(h),
  };
}

export function googleMapsUrl(h: Pick<HoardingWithPhotos, "maps_url" | "lat" | "lng">) {
  if (h.maps_url) return h.maps_url;
  if (h.lat != null && h.lng != null) return `https://www.google.com/maps/search/?api=1&query=${h.lat},${h.lng}`;
  return null;
}
