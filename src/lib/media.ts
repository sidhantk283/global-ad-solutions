import type { CartItem } from "@/components/public/enquiry-cart";
import { formatINR } from "@/lib/format";
import { locationLabel, primaryPhoto, toCartItem } from "@/lib/hoarding-view";
import { effectiveMonthlyRate } from "@/lib/pricing";
import { shelterCartItem, shelterCoverPhoto, shelterDisplayArea, shelterLocation, summariseShelter } from "@/lib/shelters";
import type { AppSettings, HoardingStatus, HoardingWithPhotos, ShelterWithDetails } from "@/lib/types";

export const MEDIA_CATEGORIES = ["hoarding", "shelter"] as const;
export type MediaCategory = (typeof MEDIA_CATEGORIES)[number];

export const MEDIA_CATEGORY_LABELS: Record<MediaCategory, string> = {
  hoarding: "Hoarding & billboard",
  shelter: "Bus shelter",
};

export interface MediaFilters {
  category?: MediaCategory;
  q?: string;
  district?: string;
  area?: string;
  maxPrice?: number;
  minArea?: number;
  maxArea?: number;
  availableOnly?: boolean;
}

export function parseMediaFilters(sp: Record<string, string | string[] | undefined>): MediaFilters {
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).trim() : "");
  const num = (k: string) => {
    const v = Number(str(k));
    return str(k) !== "" && Number.isFinite(v) && v >= 0 ? v : undefined;
  };
  const category = str("category") as MediaCategory;
  return {
    category: MEDIA_CATEGORIES.includes(category) ? category : undefined,
    q: str("q") || undefined,
    district: str("district") || undefined,
    area: str("area") || undefined,
    maxPrice: num("maxPrice"),
    minArea: num("minArea"),
    maxArea: num("maxArea"),
    availableOnly: str("available") === "1" || undefined,
  };
}

/** A hoarding or bus shelter in the shape the combined catalogue filters and maps. */
export interface MediaListing {
  category: MediaCategory;
  id: string;
  code: string;
  name: string;
  district: string;
  area: string;
  location: string;
  /** Text matched by the search box. */
  searchText: string;
  href: string;
  photo?: string;
  /** Hoarding: effective monthly rate. Shelter: the single package price. */
  price: number | null;
  /** Hoarding: its area. Shelter: combined front, side and back display area. */
  minArea: number;
  maxArea: number;
  available: boolean;
  status: HoardingStatus;
  lat: number | null;
  lng: number | null;
  /** What "Select all" adds: the hoarding itself, or the whole bus shelter package. */
  selectable: CartItem[];
}

export function hoardingListing(h: HoardingWithPhotos, settings: AppSettings): MediaListing {
  return {
    category: "hoarding",
    id: h.id,
    code: h.code,
    name: h.name,
    district: h.district,
    area: h.area,
    location: locationLabel(h),
    searchText: [h.code, h.name, h.district, h.area, h.road, h.address, h.landmarks].join(" ").toLowerCase(),
    href: `/hoardings/${h.code}`,
    photo: primaryPhoto(h),
    price: effectiveMonthlyRate(h, settings),
    minArea: h.area_sqft,
    maxArea: h.area_sqft,
    available: h.status === "available",
    status: h.status,
    lat: h.lat,
    lng: h.lng,
    selectable: h.status === "available" ? [toCartItem(h, settings)] : [],
  };
}

export function shelterListing(s: ShelterWithDetails): MediaListing {
  const summary = summariseShelter(s);
  const area = shelterDisplayArea(s);
  return {
    category: "shelter",
    id: s.id,
    code: s.code,
    name: s.name,
    district: s.district,
    area: s.area,
    location: shelterLocation(s),
    searchText: [s.code, s.name, s.district, s.area, s.road, s.address, s.landmarks, s.route_info].join(" ").toLowerCase(),
    href: `/bus-shelter-advertising/${s.code}`,
    photo: shelterCoverPhoto(s),
    price: summary.price,
    minArea: area,
    maxArea: area,
    available: summary.status === "available",
    status: summary.status,
    lat: s.lat,
    lng: s.lng,
    selectable: s.status === "available" ? [shelterCartItem(s)] : [],
  };
}

export function matchesMediaFilters(l: MediaListing, f: MediaFilters) {
  if (f.category && l.category !== f.category) return false;
  if (f.district && l.district !== f.district) return false;
  if (f.area && l.area !== f.area) return false;
  if (f.q && !l.searchText.includes(f.q.toLowerCase())) return false;
  if (f.maxPrice != null && (l.price == null || l.price > f.maxPrice)) return false;
  // Size ranges overlap: a shelter matches on its combined display area.
  if (f.minArea != null && l.maxArea < f.minArea) return false;
  if (f.maxArea != null && (l.maxArea === 0 || l.minArea > f.maxArea)) return false;
  if (f.availableOnly && !l.available) return false;
  return true;
}

export function mediaMapSubtitle(l: MediaListing) {
  const price = l.price == null ? "" : ` · ${formatINR(l.price)}/mo`;
  return `${MEDIA_CATEGORY_LABELS[l.category]} · ${l.location}${price}`;
}
