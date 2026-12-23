"use server";

import { revalidatePath } from "next/cache";
import { assertAdmin, assertCanEdit } from "@/lib/auth";
import { dbError, runAction } from "@/lib/actions";
import { PHOTO_BUCKET } from "@/lib/env";
import { createClient } from "@/lib/supabase/server";
import { HOARDING_STATUSES, SHELTER_PHOTO_VIEWS, type HoardingStatus, type ShelterPhotoView } from "@/lib/types";
import { busShelterSchema, firstError, shelterPackageSchema, shelterPanelSchema } from "@/lib/validation";

function revalidateShelters(shelterId?: string, code?: string) {
  revalidatePath("/admin/bus-shelters");
  revalidatePath("/bus-shelter-advertising");
  revalidatePath("/advertising-media");
  revalidatePath("/enquiry");
  revalidatePath("/");
  if (shelterId) revalidatePath(`/admin/bus-shelters/${shelterId}`);
  if (code) revalidatePath(`/bus-shelter-advertising/${code}`);
}

async function shelterCode(shelterId: string) {
  const supabase = await createClient();
  const { data } = await supabase.from("bus_shelters").select("code").eq("id", shelterId).single();
  return data?.code as string | undefined;
}

export async function saveShelter(id: string | null, input: unknown) {
  return runAction(async () => {
    await assertCanEdit();
    const parsed = busShelterSchema.safeParse(input);
    if (!parsed.success) throw new Error(firstError(parsed.error));
    const supabase = await createClient();
    const values = { ...parsed.data, code: parsed.data.code.toUpperCase() };

    if (id) {
      if (!values.code) throw new Error("Shelter ID is required");
      const { data, error } = await supabase.from("bus_shelters").update(values).eq("id", id).select("id, code").single();
      dbError(error);
      revalidateShelters(data!.id, data!.code);
      return { id: data!.id as string };
    }
    const { data, error } = await supabase.from("bus_shelters").insert(values).select("id, code").single();
    dbError(error);
    revalidateShelters(data!.id, data!.code);
    return { id: data!.id as string };
  }, "Bus shelter saved");
}

/** Shelters are never deleted: archiving hides them everywhere but keeps photos and enquiry history. */
export async function archiveShelter(id: string) {
  return runAction(async () => {
    await assertAdmin();
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("bus_shelters")
      .update({ archived_at: new Date().toISOString(), is_published: false, is_featured: false })
      .eq("id", id)
      .select("code")
      .single();
    dbError(error);
    revalidateShelters(id, data?.code);
  }, "Bus shelter archived. It is hidden from the website and can be restored at any time.");
}

export async function restoreShelter(id: string) {
  return runAction(async () => {
    await assertAdmin();
    const supabase = await createClient();
    const { data, error } = await supabase.from("bus_shelters").update({ archived_at: null }).eq("id", id).select("code").single();
    dbError(error);
    revalidateShelters(id, data?.code);
  }, "Bus shelter restored. Publish it again when it should appear on the website.");
}

export async function setShelterPermissionVerified(id: string, verified: boolean) {
  return runAction(async () => {
    await assertAdmin();
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("bus_shelters")
      .update({ permission_verified_at: verified ? new Date().toISOString() : null })
      .eq("id", id)
      .select("code")
      .single();
    dbError(error);
    revalidateShelters(id, data?.code);
  }, verified ? "Permission marked as verified" : "Verification removed");
}

export async function savePanel(shelterId: string, panelId: string | null, input: unknown) {
  return runAction(async () => {
    await assertCanEdit();
    const parsed = shelterPanelSchema.safeParse(input);
    if (!parsed.success) throw new Error(firstError(parsed.error));
    const supabase = await createClient();
    if (panelId) {
      const { error } = await supabase.from("shelter_panels").update(parsed.data).eq("id", panelId).eq("shelter_id", shelterId);
      dbError(error);
    } else {
      const { count } = await supabase.from("shelter_panels").select("id", { count: "exact", head: true }).eq("shelter_id", shelterId);
      const { error } = await supabase.from("shelter_panels").insert({ ...parsed.data, shelter_id: shelterId, sort_order: count ?? 0 });
      dbError(error);
    }
    revalidateShelters(shelterId, await shelterCode(shelterId));
  }, "Panel saved");
}

export async function setPanelStatus(panelId: string, status: HoardingStatus) {
  return runAction(async () => {
    await assertCanEdit();
    if (!HOARDING_STATUSES.includes(status)) throw new Error("Invalid status");
    const supabase = await createClient();
    const { data, error } = await supabase.from("shelter_panels").update({ status }).eq("id", panelId).select("shelter_id").single();
    dbError(error);
    revalidateShelters(data!.shelter_id, await shelterCode(data!.shelter_id));
  }, "Panel status updated");
}

export async function setPanelArchived(panelId: string, archived: boolean) {
  return runAction(async () => {
    await assertCanEdit();
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("shelter_panels")
      .update({ archived_at: archived ? new Date().toISOString() : null })
      .eq("id", panelId)
      .select("shelter_id")
      .single();
    dbError(error);
    revalidateShelters(data!.shelter_id, await shelterCode(data!.shelter_id));
  }, archived ? "Panel archived" : "Panel restored");
}

export async function savePackage(shelterId: string, packageId: string | null, input: unknown) {
  return runAction(async () => {
    await assertCanEdit();
    const parsed = shelterPackageSchema.safeParse(input);
    if (!parsed.success) throw new Error(firstError(parsed.error));
    const { panel_ids, ...values } = parsed.data;
    const supabase = await createClient();
    let id = packageId;
    if (id) {
      const { error } = await supabase.from("shelter_packages").update(values).eq("id", id).eq("shelter_id", shelterId);
      dbError(error);
      const { error: delErr } = await supabase.from("shelter_package_panels").delete().eq("package_id", id);
      dbError(delErr);
    } else {
      const { count } = await supabase.from("shelter_packages").select("id", { count: "exact", head: true }).eq("shelter_id", shelterId);
      const { data, error } = await supabase
        .from("shelter_packages")
        .insert({ ...values, shelter_id: shelterId, sort_order: count ?? 0 })
        .select("id")
        .single();
      dbError(error);
      id = data!.id as string;
    }
    const { error: linkErr } = await supabase
      .from("shelter_package_panels")
      .insert([...new Set(panel_ids)].map((panel_id) => ({ package_id: id, panel_id })));
    dbError(linkErr);
    revalidateShelters(shelterId, await shelterCode(shelterId));
  }, "Package saved");
}

export async function setPackageArchived(packageId: string, archived: boolean) {
  return runAction(async () => {
    await assertCanEdit();
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("shelter_packages")
      .update({ archived_at: archived ? new Date().toISOString() : null })
      .eq("id", packageId)
      .select("shelter_id")
      .single();
    dbError(error);
    revalidateShelters(data!.shelter_id, await shelterCode(data!.shelter_id));
  }, archived ? "Package archived" : "Package restored");
}

export async function addShelterPhoto(shelterId: string, storagePath: string) {
  return runAction(async () => {
    await assertCanEdit();
    if (!storagePath.startsWith(`shelters/${shelterId}/`)) throw new Error("Invalid photo path");
    const supabase = await createClient();
    const {
      data: { publicUrl },
    } = supabase.storage.from(PHOTO_BUCKET).getPublicUrl(storagePath);
    const { count } = await supabase.from("bus_shelter_photos").select("id", { count: "exact", head: true }).eq("shelter_id", shelterId);
    const { data, error } = await supabase
      .from("bus_shelter_photos")
      .insert({ shelter_id: shelterId, storage_path: storagePath, url: publicUrl, sort_order: count ?? 0 })
      .select("id")
      .single();
    dbError(error);
    revalidateShelters(shelterId, await shelterCode(shelterId));
    return { id: data!.id as string };
  });
}

export async function deleteShelterPhoto(photoId: string) {
  return runAction(async () => {
    await assertCanEdit();
    const supabase = await createClient();
    const { data: photo } = await supabase.from("bus_shelter_photos").select("*").eq("id", photoId).single();
    if (!photo) throw new Error("Photo not found");
    await supabase.storage.from(PHOTO_BUCKET).remove([photo.storage_path]);
    const { error } = await supabase.from("bus_shelter_photos").delete().eq("id", photoId);
    dbError(error);
    revalidateShelters(photo.shelter_id, await shelterCode(photo.shelter_id));
  }, "Photo removed");
}

export async function reorderShelterPhotos(shelterId: string, orderedIds: string[]) {
  return runAction(async () => {
    await assertCanEdit();
    const supabase = await createClient();
    await Promise.all(
      orderedIds.map((id, i) => supabase.from("bus_shelter_photos").update({ sort_order: i }).eq("id", id).eq("shelter_id", shelterId)),
    );
    revalidateShelters(shelterId, await shelterCode(shelterId));
  });
}

export async function tagShelterPhoto(photoId: string, view: ShelterPhotoView, panelId: string | null) {
  return runAction(async () => {
    await assertCanEdit();
    if (!SHELTER_PHOTO_VIEWS.includes(view)) throw new Error("Invalid photo view");
    const supabase = await createClient();
    if (panelId) {
      const { data: photo } = await supabase.from("bus_shelter_photos").select("shelter_id").eq("id", photoId).single();
      const { count } = await supabase
        .from("shelter_panels")
        .select("id", { count: "exact", head: true })
        .eq("id", panelId)
        .eq("shelter_id", photo?.shelter_id ?? "");
      if (!count) throw new Error("That panel belongs to a different shelter");
    }
    const { data, error } = await supabase
      .from("bus_shelter_photos")
      .update({ view, panel_id: panelId || null })
      .eq("id", photoId)
      .select("shelter_id")
      .single();
    dbError(error);
    revalidateShelters(data!.shelter_id, await shelterCode(data!.shelter_id));
  });
}
