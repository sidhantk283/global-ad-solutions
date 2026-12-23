"use server";

import { createClient } from "@/lib/supabase/server";
import { enquirySchema, fieldErrors, type EnquiryInput } from "@/lib/validation";

export type SubmitEnquiryResult =
  | { ok: true; code: string }
  | { ok: false; error: string; fieldErrors?: Record<string, string> };

export async function submitEnquiry(input: EnquiryInput): Promise<SubmitEnquiryResult> {
  const parsed = enquirySchema.safeParse(input);
  if (!parsed.success) {
    return { ok: false, error: "Please fix the highlighted fields.", fieldErrors: fieldErrors(parsed.error) };
  }
  const d = parsed.data;
  if (d.website) return { ok: true, code: "ENQ-RECEIVED" };

  const supabase = await createClient();
  const { data, error } = await supabase.rpc("submit_enquiry", {
    p_company: d.company,
    p_contact_name: d.contact_name,
    p_phone: d.phone,
    p_email: d.email,
    p_start_date: d.start_date,
    p_end_date: d.end_date,
    p_budget: d.budget,
    p_requirements: d.requirements,
    p_hoarding_ids: d.hoarding_ids,
    p_panel_ids: d.panel_ids,
    p_package_ids: d.package_ids,
    p_shelter_ids: d.shelter_ids,
  });

  if (error) {
    console.error("submit_enquiry failed", error);
    return { ok: false, error: "We couldn't submit your enquiry. Please try again or contact us on WhatsApp." };
  }
  return { ok: true, code: data as string };
}
