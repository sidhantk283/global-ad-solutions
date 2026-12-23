import "server-only";
import { unstable_rethrow } from "next/navigation";
import { cache } from "react";
import { createClient } from "@/lib/supabase/server";
import type { ShelterWithDetails } from "@/lib/types";

const SHELTER_SELECT = "*, shelter_panels(*), shelter_packages(*, shelter_package_panels(panel_id)), bus_shelter_photos(*)";

const num = (v: unknown) => (v == null ? null : Number(v));

/** Postgres numerics arrive as strings and children arrive unsorted; normalise once at the boundary. */
export function normaliseShelter(row: Record<string, unknown>): ShelterWithDetails {
  const panels = ((row.shelter_panels as Record<string, unknown>[]) ?? [])
    .map((p) => ({
      ...p,
      width_ft: Number(p.width_ft),
      height_ft: Number(p.height_ft),
      area_sqft: Number(p.area_sqft),
      monthly_price: Number(p.monthly_price),
      installation_charge: num(p.installation_charge),
      printing_charge: num(p.printing_charge),
      sort_order: Number(p.sort_order),
    }))
    .sort((a, b) => a.sort_order - b.sort_order);
  const packages = ((row.shelter_packages as Record<string, unknown>[]) ?? [])
    .map(({ shelter_package_panels, ...k }) => ({
      ...k,
      monthly_price: Number(k.monthly_price),
      installation_charge: num(k.installation_charge),
      printing_charge: num(k.printing_charge),
      panel_ids: ((shelter_package_panels as { panel_id: string }[]) ?? []).map((x) => x.panel_id),
      sort_order: Number(k.sort_order),
    }))
    .sort((a, b) => a.sort_order - b.sort_order);
  const photos = [...((row.bus_shelter_photos as { sort_order: number }[]) ?? [])].sort((a, b) => a.sort_order - b.sort_order);
  return {
    ...row,
    lat: num(row.lat),
    lng: num(row.lng),
    front_width_ft: num(row.front_width_ft),
    front_height_ft: num(row.front_height_ft),
    side_width_ft: num(row.side_width_ft),
    side_height_ft: num(row.side_height_ft),
    back_width_ft: num(row.back_width_ft),
    back_height_ft: num(row.back_height_ft),
    monthly_price: Number(row.monthly_price ?? 0),
    other_charges: num(row.other_charges),
    shelter_panels: panels,
    shelter_packages: packages,
    bus_shelter_photos: photos,
  } as unknown as ShelterWithDetails;
}

export interface ShelterFilters {
  q?: string;
  district?: string;
  area?: string;
  maxPrice?: number;
  availableOnly?: boolean;
  /** Admin only: show archived shelters instead of live ones. */
  archived?: boolean;
}

export function parseShelterFilters(sp: Record<string, string | string[] | undefined>): ShelterFilters {
  const str = (k: string) => (typeof sp[k] === "string" ? (sp[k] as string).trim() : "");
  const maxPrice = Number(str("maxPrice"));
  return {
    q: str("q") || undefined,
    district: str("district") || undefined,
    area: str("area") || undefined,
    maxPrice: str("maxPrice") !== "" && Number.isFinite(maxPrice) ? maxPrice : undefined,
    availableOnly: str("available") === "1" || undefined,
    archived: str("archived") === "1" || undefined,
  };
}

/**
 * Public callers get published, non-archived, non-inactive shelters. Staff (`includeUnpublished`) also get
 * unpublished and inactive ones; archived shelters only appear with `filters.archived`.
 * Price and availability filters depend on the shelter package, so callers apply them with `matchesShelterFilters`.
 */
export async function listShelters(filters: ShelterFilters = {}, opts: { includeUnpublished?: boolean } = {}) {
  const supabase = await createClient();
  let query = supabase.from("bus_shelters").select(SHELTER_SELECT);
  if (!opts.includeUnpublished) query = query.eq("is_published", true).neq("status", "inactive");
  query = opts.includeUnpublished && filters.archived ? query.not("archived_at", "is", null) : query.is("archived_at", null);
  if (filters.district) query = query.eq("district", filters.district);
  if (filters.area) query = query.eq("area", filters.area);
  if (filters.q) {
    const term = filters.q.replace(/[%,()]/g, " ");
    query = query.or(["code", "name", "area", "road", "landmarks", "route_info"].map((c) => `${c}.ilike.%${term}%`).join(","));
  }
  const { data, error } = await query.order("is_featured", { ascending: false }).order("code");
  if (error) throw new Error(error.message);
  return (data ?? []).map((r) => normaliseShelter(r));
}

/** For pages where shelters sit beside hoardings: a shelter failure must not take the hoardings down too. */
export async function listSheltersOrEmpty(context: string) {
  try {
    return await listShelters();
  } catch (err) {
    unstable_rethrow(err);
    console.error(`${context}: could not load bus shelters`, err);
    return [];
  }
}

/** Finds a shelter by its current ID or a previous one (callers redirect when `code` differs). */
export const getShelterByCode = cache(async (code: string) => {
  const wanted = code.trim().toUpperCase();
  if (!/^[A-Z0-9-]{1,30}$/.test(wanted)) return null;
  const supabase = await createClient();
  const { data } = await supabase
    .from("bus_shelters")
    .select(SHELTER_SELECT)
    .or(`code.eq.${wanted},previous_codes.cs.{${wanted}}`)
    .limit(5);
  const match = data?.find((s) => s.code === wanted) ?? data?.[0];
  return match ? normaliseShelter(match) : null;
});

export async function getShelterById(id: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("bus_shelters").select(SHELTER_SELECT).eq("id", id).maybeSingle();
  return data ? normaliseShelter(data) : null;
}

export async function getShelterFilterOptions() {
  const supabase = await createClient();
  const { data } = await supabase
    .from("bus_shelters")
    .select("district, area")
    .eq("is_published", true)
    .neq("status", "inactive")
    .is("archived_at", null);
  const areas = [...new Set((data ?? []).map((r) => r.area).filter(Boolean))].sort();
  return { areas };
}
