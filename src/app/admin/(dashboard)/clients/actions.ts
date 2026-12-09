"use server";

import { revalidatePath } from "next/cache";
import { assertCanEdit } from "@/lib/auth";
import { dbError, runAction } from "@/lib/actions";
import { createClient } from "@/lib/supabase/server";
import { clientSchema, firstError } from "@/lib/validation";

export async function saveClient(id: string | null, input: unknown) {
  return runAction(async () => {
    await assertCanEdit();
    const parsed = clientSchema.safeParse(input);
    if (!parsed.success) throw new Error(firstError(parsed.error));
    const supabase = await createClient();
    const values = { ...parsed.data, extra_contacts: parsed.data.extra_contacts.filter((c) => c.name || c.phone || c.email) };

    const query = id
      ? supabase.from("clients").update(values).eq("id", id).select("id").single()
      : supabase.from("clients").insert(values).select("id").single();
    const { data, error } = await query;
    dbError(error);
    revalidatePath("/admin/clients");
    if (id) revalidatePath(`/admin/clients/${id}`);
    return { id: data!.id as string };
  }, "Client saved");
}

export async function setClientArchived(id: string, archived: boolean) {
  return runAction(async () => {
    await assertCanEdit();
    const supabase = await createClient();
    const { error } = await supabase
      .from("clients")
      .update({ archived_at: archived ? new Date().toISOString() : null })
      .eq("id", id);
    dbError(error);
    revalidatePath("/admin/clients");
    revalidatePath(`/admin/clients/${id}`);
  }, archived ? "Client archived" : "Client restored");
}
