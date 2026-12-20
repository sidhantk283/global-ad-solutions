"use server";

import { revalidatePath } from "next/cache";
import { assertAdmin, assertCanEdit } from "@/lib/auth";
import { dbError, runAction } from "@/lib/actions";
import { PHOTO_BUCKET } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { todayISO } from "@/lib/format";
import { HOARDING_STATUSES, PHOTO_KINDS, type HoardingStatus, type PhotoKind } from "@/lib/types";
import { firstError, hoardingSchema } from "@/lib/validation";

function revalidateInventory(code?: string) {
  revalidatePath("/admin/hoardings");
  revalidatePath("/admin/map");
  revalidatePath("/hoardings");
  revalidatePath("/");
  if (code) revalidatePath(`/hoardings/${code}`);
}

export async function saveHoarding(id: string | null, input: unknown) {
  return runAction(async () => {
    await assertCanEdit();
    const parsed = hoardingSchema.safeParse(input);
    if (!parsed.success) throw new Error(firstError(parsed.error));
    const supabase = await createClient();
    const values = { ...parsed.data, code: parsed.data.code.toUpperCase() };

    if (id) {
      if (!values.code) throw new Error("Hoarding ID is required");
      const { data, error } = await supabase.from("hoardings").update(values).eq("id", id).select("id, code").single();
      dbError(error);
      revalidateInventory(data!.code);
      return { id: data!.id as string };
    }
    const { data, error } = await supabase.from("hoardings").insert(values).select("id, code").single();
    dbError(error);
    revalidateInventory(data!.code);
    return { id: data!.id as string };
  }, "Hoarding saved");
}

/** Hoardings are never deleted: archiving hides them everywhere but keeps photos, bookings and proposals intact. */
export async function archiveHoarding(id: string) {
  return runAction(async () => {
    await assertAdmin();
    const supabase = await createClient();
    const { count } = await supabase
      .from("booking_hoardings")
      .select("id", { count: "exact", head: true })
      .eq("hoarding_id", id)
      .eq("is_active", true)
      .gte("end_date", todayISO());
    if (count) throw new Error("This hoarding has current or upcoming bookings. Cancel or finish them before archiving.");
    const { data, error } = await supabase
      .from("hoardings")
      .update({ archived_at: new Date().toISOString(), is_published: false, is_featured: false })
      .eq("id", id)
      .select("code")
      .single();
    dbError(error);
    revalidateInventory(data?.code);
    revalidatePath(`/admin/hoardings/${id}`);
  }, "Hoarding archived. It is hidden from the website and can be restored at any time.");
}

export async function restoreHoarding(id: string) {
  return runAction(async () => {
    await assertAdmin();
    const supabase = await createClient();
    const { data, error } = await supabase.from("hoardings").update({ archived_at: null }).eq("id", id).select("code").single();
    dbError(error);
    revalidateInventory(data?.code);
    revalidatePath(`/admin/hoardings/${id}`);
  }, "Hoarding restored. Publish it again when it should appear on the website.");
}

export async function setPermissionVerified(id: string, verified: boolean) {
  return runAction(async () => {
    await assertAdmin();
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("hoardings")
      .update({ permission_verified_at: verified ? new Date().toISOString() : null })
      .eq("id", id)
      .select("code")
      .single();
    dbError(error);
    revalidateInventory(data?.code);
    revalidatePath(`/admin/hoardings/${id}`);
  }, verified ? "Permission marked as verified" : "Verification removed");
}

export async function setPhotoKind(photoId: string, kind: PhotoKind) {
  return runAction(async () => {
    await assertCanEdit();
    if (!PHOTO_KINDS.includes(kind)) throw new Error("Invalid photo type");
    const supabase = await createClient();
    const { data, error } = await supabase.from("hoarding_photos").update({ kind }).eq("id", photoId).select("hoarding_id").single();
    dbError(error);
    revalidatePath(`/admin/hoardings/${data!.hoarding_id}`);
    revalidateInventory();
  });
}

export async function setHoardingStatus(id: string, status: HoardingStatus) {
  return runAction(async () => {
    await assertCanEdit();
    if (!HOARDING_STATUSES.includes(status)) throw new Error("Invalid status");
    const supabase = await createClient();
    const { data, error } = await supabase.from("hoardings").update({ status }).eq("id", id).select("code").single();
    dbError(error);
    revalidateInventory(data?.code);
  }, "Status updated");
}

export async function addPhoto(hoardingId: string, storagePath: string, caption = "") {
  return runAction(async () => {
    await assertCanEdit();
    const supabase = await createClient();
    const {
      data: { publicUrl },
    } = supabase.storage.from(PHOTO_BUCKET).getPublicUrl(storagePath);
    const { count } = await supabase.from("hoarding_photos").select("id", { count: "exact", head: true }).eq("hoarding_id", hoardingId);
    const { error } = await supabase
      .from("hoarding_photos")
      .insert({ hoarding_id: hoardingId, storage_path: storagePath, url: publicUrl, caption, sort_order: count ?? 0 });
    dbError(error);
    revalidatePath(`/admin/hoardings/${hoardingId}`);
    revalidateInventory();
  });
}

export async function deletePhoto(photoId: string) {
  return runAction(async () => {
    await assertCanEdit();
    const supabase = await createClient();
    const { data: photo } = await supabase.from("hoarding_photos").select("*").eq("id", photoId).single();
    if (!photo) throw new Error("Photo not found");
    await supabase.storage.from(PHOTO_BUCKET).remove([photo.storage_path]);
    const { error } = await supabase.from("hoarding_photos").delete().eq("id", photoId);
    dbError(error);
    revalidatePath(`/admin/hoardings/${photo.hoarding_id}`);
    revalidateInventory();
  }, "Photo removed");
}

export async function reorderPhotos(hoardingId: string, orderedIds: string[]) {
  return runAction(async () => {
    await assertCanEdit();
    const supabase = await createClient();
    await Promise.all(
      orderedIds.map((id, i) => supabase.from("hoarding_photos").update({ sort_order: i }).eq("id", id).eq("hoarding_id", hoardingId)),
    );
    revalidatePath(`/admin/hoardings/${hoardingId}`);
    revalidateInventory();
  });
}

export async function refreshStatuses() {
  return runAction(async () => {
    await assertCanEdit();
    const supabase = await createClient();
    const { error } = await supabase.rpc("refresh_hoarding_statuses");
    dbError(error);
    revalidateInventory();
  }, "Availability synced with bookings");
}
