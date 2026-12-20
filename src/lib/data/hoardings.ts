import "server-only";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import { HOARDING_STATUSES, type HoardingStatus, type HoardingWithPhotos } from "@/lib/types";

const NUMERIC_FIELDS = [
  "lat",
  "lng",
  "width_ft",
  "height_ft",
  "area_sqft",
  "monthly_price",
  "gst_percent",
  "discount_percent",
  "campaign_price",
  "other_charges",
] as const;

/** Postgres numeric columns arrive as strings; normalise once at the boundary. */
export function normaliseHoarding<T extends object>(row: T): T {
  const out: Record<string, unknown> = { ...(row as Record<string, unknown>) };
  for (const key of NUMERIC_FIELDS) {
    if (key in out && out[key] != null) out[key] = Number(out[key]);
  }
  if (Array.isArray(out.hoarding_photos)) {
    out.hoarding_photos = [...(out.hoarding_photos as { sort_order: number }[])].sort(
      (a, b) => a.sort_order - b.sort_order,
    );
  }
  return out as T;
}

export interface HoardingFilters {
  q?: string;
  district?: string;
  road?: string;
  status?: HoardingStatus | "";
  minPrice?: number;
  maxPrice?: number;
  minArea?: number;
  maxArea?: number;
  budget?: number;
  sort?: "price_asc" | "price_desc" | "size_asc" | "size_desc" | "location" | "newest";
  /** Admin only: show archived sites instead of live ones. */
  archived?: boolean;
}

export function parseHoardingFilters(sp: Record<string, string | string[] | undefined>): HoardingFilters {
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).trim() : "");
  const numOrUndef = (k: string) => {
    const v = Number(str(k));
    return str(k) !== "" && Number.isFinite(v) ? v : undefined;
  };
  const status = str("status") as HoardingStatus;
  const sort = str("sort") as HoardingFilters["sort"];
  return {
    q: str("q") || undefined,
    district: str("district") || undefined,
    road: str("road") || undefined,
    status: HOARDING_STATUSES.includes(status) ? status : undefined,
    minPrice: numOrUndef("minPrice"),
    maxPrice: numOrUndef("maxPrice"),
    minArea: numOrUndef("minArea"),
    maxArea: numOrUndef("maxArea"),
    budget: numOrUndef("budget"),
    sort: sort && ["price_asc", "price_desc", "size_asc", "size_desc", "location", "newest"].includes(sort) ? sort : undefined,
    archived: str("archived") === "1" || undefined,
  };
}

/**
 * Public callers get published, non-archived, non-inactive sites. Staff (`includeUnpublished`)
 * also get unpublished and inactive ones; archived sites only appear with `filters.archived`.
 */
export async function listHoardings(filters: HoardingFilters = {}, opts: { includeUnpublished?: boolean } = {}) {
  const supabase = await createClient();
  let query = supabase.from("hoardings").select("*, hoarding_photos(*)");

  if (!opts.includeUnpublished) query = query.eq("is_published", true).neq("status", "inactive");
  query = opts.includeUnpublished && filters.archived ? query.not("archived_at", "is", null) : query.is("archived_at", null);
  if (filters.district) query = query.eq("district", filters.district);
  if (filters.road) query = query.eq("road", filters.road);
  if (filters.status) query = query.eq("status", filters.status);
  if (filters.minPrice != null) query = query.gte("monthly_price", filters.minPrice);
  if (filters.maxPrice != null) query = query.lte("monthly_price", filters.maxPrice);
  if (filters.budget != null) query = query.lte("monthly_price", filters.budget);
  if (filters.minArea != null) query = query.gte("area_sqft", filters.minArea);
  if (filters.maxArea != null) query = query.lte("area_sqft", filters.maxArea);
  if (filters.q) {
    const term = filters.q.replace(/[%,()]/g, " ");
    query = query.or(
      ["code", "name", "district", "area", "road", "address", "landmarks"].map((c) => `${c}.ilike.%${term}%`).join(","),
    );
  }

  switch (filters.sort) {
    case "price_asc":
      query = query.order("monthly_price", { ascending: true });
      break;
    case "price_desc":
      query = query.order("monthly_price", { ascending: false });
      break;
    case "size_asc":
      query = query.order("area_sqft", { ascending: true });
      break;
    case "size_desc":
      query = query.order("area_sqft", { ascending: false });
      break;
    case "location":
      query = query.order("district").order("area").order("road");
      break;
    default:
      query = query.order("is_featured", { ascending: false }).order("created_at", { ascending: false });
  }

  const { data, error } = await query;
  if (error) throw new Error(error.message);
  return (data ?? []).map((h) => normaliseHoarding(h)) as HoardingWithPhotos[];
}

/** Finds a hoarding by its current ID or a previous one (callers redirect when `code` differs). */
export const getHoardingByCode = cache(async (code: string) => {
  const wanted = code.trim().toUpperCase();
  if (!/^[A-Z0-9-]{1,30}$/.test(wanted)) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("hoardings")
    .select("*, hoarding_photos(*)")
    .or(`code.eq.${wanted},previous_codes.cs.{${wanted}}`)
    .limit(5);
  const match = data?.find((h) => h.code === wanted) ?? data?.[0];
  return match ? (normaliseHoarding(match) as HoardingWithPhotos) : null;
});

export async function getHoardingById(id: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("hoardings").select("*, hoarding_photos(*)").eq("id", id).maybeSingle();
  return data ? (normaliseHoarding(data) as HoardingWithPhotos) : null;
}

export async function getFilterOptions() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("hoardings")
    .select("district, road")
    .eq("is_published", true)
    .neq("status", "inactive")
    .is("archived_at", null);
  const districts = [...new Set((data ?? []).map((r) => r.district).filter(Boolean))].sort();
  const roads = [...new Set((data ?? []).map((r) => r.road).filter(Boolean))].sort();
  return { districts, roads };
}

export async function getBookedWindows(hoardingId: string) {
  const supabase = await createClient();
  const { data } = await supabase.rpc("hoarding_booked_windows", { p_hoarding_id: hoardingId });
  return (data ?? []) as { start_date: string; end_date: string }[];
}

/** Distance in km (haversine) — used for "nearby sites". */
export function distanceKm(a: { lat: number; lng: number }, b: { lat: number; lng: number }) {
  const R = 6371;
  const dLat = ((b.lat - a.lat) * Math.PI) / 180;
  const dLng = ((b.lng - a.lng) * Math.PI) / 180;
  const s =
    Math.sin(dLat / 2) ** 2 + Math.cos((a.lat * Math.PI) / 180) * Math.cos((b.lat * Math.PI) / 180) * Math.sin(dLng / 2) ** 2;
  return 2 * R * Math.asin(Math.sqrt(s));
}
