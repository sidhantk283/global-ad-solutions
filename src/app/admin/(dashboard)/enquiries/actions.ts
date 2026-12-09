"use server";

import { revalidatePath } from "next/cache";
import { assertCanEdit } from "@/lib/auth";
import { dbError, runAction } from "@/lib/actions";
import { createClient } from "@/lib/supabase/server";
import { ENQUIRY_STATUSES, type EnquiryStatus } from "@/lib/types";

function revalidateEnquiry(id: string) {
  revalidatePath("/admin/enquiries");
  revalidatePath(`/admin/enquiries/${id}`);
  revalidatePath("/admin");
}

export async function updateEnquiry(id: string, values: { status?: EnquiryStatus; admin_notes?: string }) {
  return runAction(async () => {
    await assertCanEdit();
    if (values.status && !ENQUIRY_STATUSES.includes(values.status)) throw new Error("Invalid status");
    const supabase = await createClient();
    const { error } = await supabase.from("enquiries").update(values).eq("id", id);
    dbError(error);
    revalidateEnquiry(id);
  }, "Enquiry updated");
}

export async function convertEnquiryToClient(id: string) {
  return runAction(async () => {
    await assertCanEdit();
    const supabase = await createClient();
    const { data: enquiry, error: e1 } = await supabase.from("enquiries").select("*").eq("id", id).single();
    dbError(e1);
    if (enquiry.client_id) return { clientId: enquiry.client_id as string };

    const { data: client, error: e2 } = await supabase
      .from("clients")
      .insert({
        company: enquiry.company,
        contact_name: enquiry.contact_name,
        phone: enquiry.phone,
        email: enquiry.email,
        tags: ["prospect"],
        notes: enquiry.requirements ? `From enquiry ${enquiry.code}: ${enquiry.requirements}` : `From enquiry ${enquiry.code}`,
      })
      .select("id")
      .single();
    dbError(e2);

    const { error: e3 } = await supabase
      .from("enquiries")
      .update({ client_id: client!.id, status: enquiry.status === "new" ? "in_discussion" : enquiry.status })
      .eq("id", id);
    dbError(e3);
    revalidateEnquiry(id);
    revalidatePath("/admin/clients");
    return { clientId: client!.id as string };
  }, "Client created from enquiry");
}

export async function attachEnquiryToClient(id: string, clientId: string | null) {
  return runAction(async () => {
    await assertCanEdit();
    const supabase = await createClient();
    const { error } = await supabase.from("enquiries").update({ client_id: clientId }).eq("id", id);
    dbError(error);
    revalidateEnquiry(id);
    if (clientId) revalidatePath(`/admin/clients/${clientId}`);
  }, "Client linked");
}
