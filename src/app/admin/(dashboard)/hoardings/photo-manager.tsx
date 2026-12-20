"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useRef, useState, useTransition } from "react";
import { ArrowLeft, ArrowRight, ImagePlus, Moon, RefreshCw, Star, Sun, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert } from "@/components/ui/misc";
import { PHOTO_BUCKET } from "@/lib/env";
import { resizeToJpeg } from "@/lib/image-resize";
import { createClient } from "@/lib/supabase/client";
import type { HoardingPhoto } from "@/lib/types";
import { addPhoto, deletePhoto, reorderPhotos, setPhotoKind } from "./actions";

export function PhotoManager({ hoardingId, photos, canEdit }: { hoardingId: string; photos: HoardingPhoto[]; canEdit: boolean }) {
  const router = useRouter();
  const inputRef = useRef<HTMLInputElement>(null);
  const replaceTarget = useRef<HoardingPhoto | null>(null);
  const [busy, setBusy] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);

  async function upload(files: FileList | null) {
    if (!files?.length) return;
    setBusy(true);
    setError(null);
    const supabase = createClient();
    try {
      for (const file of Array.from(files)) {
        if (!file.type.startsWith("image/")) throw new Error(`${file.name} is not an image`);
        const blob = await resizeToJpeg(file);
        const path = `${hoardingId}/${crypto.randomUUID()}.jpg`;
        const { error: upErr } = await supabase.storage.from(PHOTO_BUCKET).upload(path, blob, { contentType: "image/jpeg", cacheControl: "31536000" });
        if (upErr) throw new Error(upErr.message);
        const res = await addPhoto(hoardingId, path);
        if (!res.ok) throw new Error(res.error);
      }
      if (replaceTarget.current) {
        const old = replaceTarget.current;
        replaceTarget.current = null;
        const res = await deletePhoto(old.id);
        if (!res.ok) throw new Error(res.error);
        const { data } = await supabase.from("hoarding_photos").select("id").eq("hoarding_id", hoardingId).order("sort_order");
        const ids = (data ?? []).map((p) => p.id);
        const newest = ids.pop();
        if (newest) {
          ids.splice(old.sort_order, 0, newest);
          await reorderPhotos(hoardingId, ids);
        }
      }
      router.refresh();
    } catch (e) {
      setError(e instanceof Error ? e.message : "Upload failed");
    } finally {
      setBusy(false);
      if (inputRef.current) inputRef.current.value = "";
    }
  }

  function move(index: number, dir: -1 | 1) {
    const ids = photos.map((p) => p.id);
    const target = index + dir;
    if (target < 0 || target >= ids.length) return;
    [ids[index], ids[target]] = [ids[target], ids[index]];
    startTransition(async () => {
      await reorderPhotos(hoardingId, ids);
      router.refresh();
    });
  }

  function makeCover(index: number) {
    const ids = photos.map((p) => p.id);
    const [id] = ids.splice(index, 1);
    startTransition(async () => {
      await reorderPhotos(hoardingId, [id, ...ids]);
      router.refresh();
    });
  }

  function toggleKind(photo: HoardingPhoto) {
    startTransition(async () => {
      const res = await setPhotoKind(photo.id, photo.kind === "night" ? "day" : "night");
      if (!res.ok) setError(res.error);
      router.refresh();
    });
  }

  function remove(photo: HoardingPhoto) {
    if (!confirm("Delete this photo?")) return;
    startTransition(async () => {
      const res = await deletePhoto(photo.id);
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
            First photo is the cover. Mark lit-up evening shots as night views with the moon button. Images are resized and stored as JPEG.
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
                {p.kind === "night" ? (
                  <span className="absolute top-2 right-2 inline-flex items-center gap-1 rounded bg-navy-950/85 px-2 py-0.5 text-[10px] font-bold text-white">
                    <Moon className="size-3" /> NIGHT
                  </span>
                ) : null}
              </div>
              {canEdit ? (
                <figcaption className="flex items-center justify-between gap-1 p-2">
                  <div className="flex gap-1">
                    <IconBtn label="Move left" onClick={() => move(i, -1)} disabled={i === 0}><ArrowLeft className="size-3.5" /></IconBtn>
                    <IconBtn label="Move right" onClick={() => move(i, 1)} disabled={i === photos.length - 1}><ArrowRight className="size-3.5" /></IconBtn>
                    <IconBtn label="Make cover" onClick={() => makeCover(i)} disabled={i === 0}><Star className="size-3.5" /></IconBtn>
                    <IconBtn label={p.kind === "night" ? "Mark as day view" : "Mark as night view"} onClick={() => toggleKind(p)}>
                      {p.kind === "night" ? <Sun className="size-3.5" /> : <Moon className="size-3.5" />}
                    </IconBtn>
                  </div>
                  <div className="flex gap-1">
                    <IconBtn
                      label="Replace"
                      onClick={() => {
                        replaceTarget.current = p;
                        if (inputRef.current) {
                          inputRef.current.multiple = false;
                          inputRef.current.click();
                          inputRef.current.multiple = true;
                        }
                      }}
                    >
                      <RefreshCw className="size-3.5" />
                    </IconBtn>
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

function IconBtn({
  children,
  label,
  onClick,
  disabled,
  danger,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  disabled?: boolean;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      disabled={disabled}
      className={`rounded-md p-1.5 transition disabled:opacity-30 ${danger ? "text-rose-600 hover:bg-rose-50" : "text-navy-600 hover:bg-navy-50"}`}
    >
      {children}
    </button>
  );
}
