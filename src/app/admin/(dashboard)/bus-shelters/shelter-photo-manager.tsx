"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { ArrowLeft, ArrowRight, ImagePlus, Star, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/misc";
import { PHOTO_BUCKET } from "@/lib/env";
import { resizeToJpeg } from "@/lib/image-resize";
import { PHOTO_VIEW_LABELS, panelLabel } from "@/lib/shelters";
import { createClient } from "@/lib/supabase/client";
import { SHELTER_PHOTO_VIEWS, type BusShelterPhoto, type ShelterPanel, type ShelterPhotoView } from "@/lib/types";
import { addShelterPhoto, deleteShelterPhoto, reorderShelterPhotos, tagShelterPhoto } from "./actions";
import { IconBtn } from "./panel-manager";

export function ShelterPhotoManager({
  shelterId,
  photos,
  panels,
  canEdit,
}: {
  shelterId: string;
  photos: BusShelterPhoto[];
  panels: ShelterPanel[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const [busy, setBusy] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const livePanels = panels.filter((p) => !p.archived_at);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setError(null);
    const supabase = createClient();
    try {
      for (const file of Array.from(files)) {
        if (!file.type.startsWith("image/")) throw new Error(`${file.name} is not an image`);
        const blob = await resizeToJpeg(file);
        const path = `shelters/${shelterId}/${crypto.randomUUID()}.jpg`;
        const { error: upErr } = await supabase.storage.from(PHOTO_BUCKET).upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
        if (upErr) throw new Error(upErr.message);
        const res = await addShelterPhoto(shelterId, path);
        if (!res.ok) throw new Error(res.error);
      }
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function reorder(ids: string[]) {
    startTransition(async () => {
      await reorderShelterPhotos(shelterId, ids);
      router.refresh();
    });
  }

  function move(index: number, dir: -1 | 1) {
    const ids = photos.map((p) => p.id);
    const target = index + dir;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    reorder(ids);
  }

  function makeCover(index: number) {
    const ids = photos.map((p) => p.id);
    const [id] = ids.splice(index, 1);
    reorder([id, ...ids]);
  }

  function tag(photo: BusShelterPhoto, view: ShelterPhotoView, panelId: string | null) {
    setError(null);
    startTransition(async () => {
      const res = await tagShelterPhoto(photo.id, view, panelId);
      if (!res.ok) setError(res.error);
      router.refresh();
    });
  }

  function remove(photo: BusShelterPhoto) {
    if (!confirm("Delete this photo?")) return;
    startTransition(async () => {
      const res = await deleteShelterPhoto(photo.id);
      if (!res.ok) setError(res.error);
      router.refresh();
    });
  }

  return (
    <section className="card p-6">
      <div className="flex items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold">Photographs</h2>
          <p className="text-xs text-navy-500">
            First photo is the cover. Tag each photo as a front, side, back, panel close-up or night view, and link close-ups to their panel.
          </p>
        </div>
        {canEdit ? (
          <Button type="button" variant="outline" disabled={busy} onClick={() => inputRef.current?.click()}>
            <ImagePlus className="size-4" /> {busy ? "Uploading…" : "Upload photos"}
          </Button>
        ) : null}
        <input ref={inputRef} type="file" accept="image/*" multiple className="hidden" onChange={(e) => upload(e.target.files)} />
      </div>
      {error ? <div className="mt-4"><Alert tone="error">{error}</Alert></div> : null}
      {photos.length === 0 ? (
        <p className="mt-6 rounded-xl border border-dashed border-navy-200 p-8 text-center text-sm text-navy-400">No photos yet.</p>
      ) : (
        <div className={`mt-6 grid gap-4 sm:grid-cols-2 lg:grid-cols-4 ${pending ? "opacity-60" : ""}`}>
          {photos.map((p, i) => (
            <figure key={p.id} className="overflow-hidden rounded-xl border border-navy-100">
              <div className="relative aspect-[4/3] bg-navy-50">
                <Image src={p.url} alt={p.caption || `Photo ${i + 1}`} fill sizes="300px" className="object-cover" />
                {i === 0 ? <span className="absolute top-2 left-2 rounded bg-gold-500 px-2 py-0.5 text-[10px] font-bold text-navy-950">COVER</span> : null}
                <span className="absolute top-2 right-2 rounded bg-navy-950/85 px-2 py-0.5 text-[10px] font-bold text-white uppercase">
                  {PHOTO_VIEW_LABELS[p.view]}
                </span>
              </div>
              {canEdit ? (
                <figcaption className="space-y-2 p-2">
                  <div className="grid grid-cols-2 gap-2">
                    <select
                      aria-label="Photo view"
                      className="input py-1 text-xs"
                      value={p.view}
                      onChange={(e) => tag(p, e.target.value as ShelterPhotoView, p.panel_id)}
                    >
                      {SHELTER_PHOTO_VIEWS.map((v) => <option key={v} value={v}>{PHOTO_VIEW_LABELS[v]}</option>)}
                    </select>
                    <select
                      aria-label="Linked panel"
                      className="input py-1 text-xs"
                      value={p.panel_id ?? ""}
                      onChange={(e) => tag(p, p.view, e.target.value || null)}
                    >
                      <option value="">No panel</option>
                      {livePanels.map((x) => <option key={x.id} value={x.id}>{panelLabel(x)}</option>)}
                    </select>
                  </div>
                  <div className="flex items-center justify-between gap-1">
                    <div className="flex gap-1">
                      {i > 0 ? <IconBtn label="Move left" onClick={() => move(i, -1)}><ArrowLeft className="size-3.5" /></IconBtn> : null}
                      {i < photos.length - 1 ? <IconBtn label="Move right" onClick={() => move(i, 1)}><ArrowRight className="size-3.5" /></IconBtn> : null}
                      {i > 0 ? <IconBtn label="Make cover" onClick={() => makeCover(i)}><Star className="size-3.5" /></IconBtn> : null}
                    </div>
                    <IconBtn label="Delete" onClick={() => remove(p)} danger><Trash2 className="size-3.5" /></IconBtn>
                  </div>
                </figcaption>
              ) : null}
            </figure>
          ))}
        </div>
      )}
    </section>
  );
}
