"use client";

import Image from "next/image";
import { useState } from "react";
import { clsx } from "clsx";
import { Moon } from "lucide-react";
import type { HoardingPhoto } from "@/lib/types";
import { PhotoPlaceholder } from "./hoarding-card";

export function PhotoGallery({ photos, alt }: { photos: HoardingPhoto[]; alt: string }) {
  const [active, setActive] = useState(0);
  const current = photos[active];

  return (
    <div>
      <div className="relative aspect-[16/10] overflow-hidden rounded-2xl bg-navy-100">
        {current ? (
          <Image src={current.url} alt={current.caption || alt} fill priority sizes="(min-width: 1024px) 60vw, 100vw" className="object-cover" />
        ) : (
          <PhotoPlaceholder />
        )}
        {current?.kind === "night" ? (
          <span className="absolute top-3 left-3 inline-flex items-center gap-1.5 rounded-md bg-navy-950/85 px-2.5 py-1 text-xs font-semibold text-white">
            <Moon className="size-3.5 text-gold-500" /> Night view
          </span>
        ) : null}
      </div>
      {photos.length > 1 ? (
        <div className="mt-3 grid grid-cols-5 gap-2">
          {photos.map((p, i) => (
            <button
              key={p.id}
              type="button"
              onClick={() => setActive(i)}
              className={clsx(
                "relative aspect-[4/3] overflow-hidden rounded-lg ring-2 transition",
                i === active ? "ring-gold-500" : "ring-transparent opacity-75 hover:opacity-100",
              )}
              aria-label={`Show photo ${i + 1}`}
            >
              <Image src={p.url} alt={p.caption || `${alt} ${p.kind === "night" ? "night view" : `photo ${i + 1}`}`} fill sizes="120px" className="object-cover" />
              {p.kind === "night" ? (
                <span className="absolute right-1 bottom-1 rounded bg-navy-950/85 p-0.5" title="Night view">
                  <Moon className="size-3 text-gold-500" />
                </span>
              ) : null}
            </button>
          ))}
        </div>
      ) : null}
    </div>
  );
}
