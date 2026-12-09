import "server-only";
import { listActiveWindows } from "@/lib/data/availability";
import { listHoardings } from "@/lib/data/hoardings";
import { getSettings } from "@/lib/data/settings";
import { primaryPhoto } from "@/lib/hoarding-view";
import { effectiveMonthlyRate, gstPercent } from "@/lib/pricing";
import { createClient } from "@/lib/supabase/server";
import type { BuilderHoarding } from "./proposal-builder";

export async function loadBuilderData() {
  const supabase = await createClient();
  const [settings, hoardings, windows, { data: clients }] = await Promise.all([
    getSettings(),
    listHoardings({ sort: "location" }, { includeUnpublished: true }),
    listActiveWindows(),
    supabase.from("clients").select("id, company").is("archived_at", null).order("company"),
  ]);

  const options: BuilderHoarding[] = hoardings.map((h) => ({
    id: h.id,
    code: h.code,
    name: h.name,
    district: h.district,
    area: h.area,
    road: h.road,
    width_ft: h.width_ft,
    height_ft: h.height_ft,
    area_sqft: h.area_sqft,
    status: h.status,
    rate: effectiveMonthlyRate(h, settings),
    gst: gstPercent(h, settings),
    photo: primaryPhoto(h),
  }));

  return { clients: clients ?? [], hoardings: options, windows };
}
