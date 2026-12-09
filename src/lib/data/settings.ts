import "server-only";
import { cache } from "react";
import { BRAND } from "@/lib/brand";
import { createClient } from "@/lib/supabase/server";
import type { AppSettings } from "@/lib/types";

export const DEFAULT_SETTINGS: AppSettings = {
  id: 1,
  company_name: BRAND.name,
  tagline: BRAND.tagline,
  phone: BRAND.phone,
  email: BRAND.email,
  address: BRAND.address,
  whatsapp_number: BRAND.whatsapp,
  contact_person: BRAND.contactPerson,
  contact_title: BRAND.contactTitle,
  hero_image_url: null,
  default_gst_percent: 18,
  global_discount_percent: 0,
  proposal_terms: "",
  proposal_footer: `${BRAND.name} · ${BRAND.services} · Goa, India`,
};

export const getSettings = cache(async (): Promise<AppSettings> => {
  const supabase = await createClient();
  const { data } = await supabase.from("app_settings").select("*").eq("id", 1).maybeSingle<AppSettings>();
  if (!data) return DEFAULT_SETTINGS;
  return {
    ...data,
    contact_person: data.contact_person ?? "",
    contact_title: data.contact_title ?? "",
    default_gst_percent: Number(data.default_gst_percent),
    global_discount_percent: Number(data.global_discount_percent),
  };
});
