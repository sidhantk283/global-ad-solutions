"use server";

import { revalidatePath } from "next/cache";
import { assertAdmin } from "@/lib/auth";
import { dbError, runAction } from "@/lib/actions";
import { createClient } from "@/lib/supabase/server";
import { STAFF_ROLES, type StaffRole } from "@/lib/types";
import { firstError, settingsSchema } from "@/lib/validation";

export async function saveSettings(input: unknown) {
  return runAction(async () => {
    await assertAdmin();
    const parsed = settingsSchema.safeParse(input);
    if (!parsed.success) throw new Error(firstError(parsed.error));
    const values = { ...parsed.data, whatsapp_number: parsed.data.whatsapp_number.replace(/\D/g, "") };
    const supabase = await createClient();
    const { error } = await supabase.from("app_settings").update(values).eq("id", 1);
    dbError(error);
    revalidatePath("/", "layout");
  }, "Settings saved");
}

export async function setStaffRole(userId: string, role: StaffRole | null) {
  return runAction(async () => {
    const session = await assertAdmin();
    if (role !== null && !STAFF_ROLES.includes(role)) throw new Error("Invalid role");
    if (userId === session.userId && role !== "admin") throw new Error("You cannot remove your own admin access.");
    const supabase = await createClient();
    const { error } = await supabase.from("profiles").update({ role }).eq("id", userId);
    dbError(error);
    revalidatePath("/admin/team");
  }, "Role updated");
}
