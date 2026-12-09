"use server";

import { revalidatePath } from "next/cache";
import { assertAdmin, assertCanEdit } from "@/lib/auth";
import { dbError, runAction } from "@/lib/actions";
import { PHOTO_BUCKET } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { HOARDING_STATUSES, type HoardingStatus } from "@/lib/types";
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

export async function deleteHoarding(id: string) {
  return runAction(async () => {
    await assertAdmin();
    const supabase = await createClient();
    const { count } = await supabase.from("booking_hoardings").select("id", { count: "exact", head: true }).eq("hoarding_id", id);
    if (count) throw new Error("This hoarding has booking history. Unpublish it instead of deleting so records stay intact.");

    const { data: photos } = await supabase.from("hoarding_photos").select("storage_path").eq("hoarding_id", id);
    const { error } = await supabase.from("hoardings").delete().eq("id", id);
    dbError(error);
    if (photos?.length) await supabase.storage.from(PHOTO_BUCKET).remove(photos.map((p) => p.storage_path));
    revalidateInventory();
  }, "Hoarding deleted");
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
