import Image from "next/image";
import Link from "next/link";
import { ArrowRight, MapPin, Maximize2, ShieldCheck } from "lucide-react";
import { AddToEnquiryButton } from "@/components/public/cart-button";
import { HoardingStatusBadge } from "@/components/ui/badges";
import { formatINR, formatSize, todayISO } from "@/lib/format";
import { isPermissionVerified } from "@/lib/permissions";
import { shelterCartItem, shelterCoverPhoto, shelterDisplayFaces, shelterLocation, summariseShelter } from "@/lib/shelters";
import type { ShelterWithDetails } from "@/lib/types";
import { PhotoPlaceholder } from "./hoarding-card";

export function ShelterCard({ shelter }: { shelter: ShelterWithDetails }) {
  const summary = summariseShelter(shelter);
  const faces = shelterDisplayFaces(shelter);
  const photo = shelterCoverPhoto(shelter);
  const href = `/bus-shelter-advertising/${shelter.code}`;
  const lead = faces[0];

  return (
    <article className="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-xl">
      <Link href={href} className="relative block aspect-[4/3] overflow-hidden bg-navy-100">
        {photo ? (
          <Image
            src={photo}
            alt={`${shelter.name} bus shelter`}
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <PhotoPlaceholder label={shelter.code} />
        )}
        <div className="absolute top-3 left-3 rounded-md bg-navy-950/85 px-2 py-1 text-[11px] font-semibold tracking-wider text-gold-500">
          {shelter.code}
        </div>
        <div className="absolute top-3 right-3">
          <HoardingStatusBadge status={summary.status} className="bg-white/95" />
        </div>
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <p className="text-[11px] font-semibold tracking-wide text-navy-400 uppercase">Bus shelter</p>
        <Link href={href}>
          <h3 className="font-display text-lg font-semibold text-navy-950 group-hover:text-navy-700">{shelter.name}</h3>
        </Link>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-navy-500">
          <MapPin className="size-3.5 text-gold-600" />
          {shelterLocation(shelter)}
          {shelter.road ? <span className="text-navy-300">· {shelter.road}</span> : null}
        </p>
        <div className="mt-4 flex flex-wrap items-center gap-x-4 gap-y-1 text-sm text-navy-700">
          {lead ? (
            <span className="inline-flex items-center gap-1.5">
              <Maximize2 className="size-3.5 text-navy-400" />
              {faces.map((f) => `${f.label.replace(" display", "").replace(" panel", "")} ${formatSize(f.width_ft, f.height_ft)}`).join(" · ")}
            </span>
          ) : (
            <span className="text-navy-400">Display sizes on request</span>
          )}
          {isPermissionVerified(shelter, todayISO()) ? (
            <span className="inline-flex items-center gap-1 text-xs font-medium text-emerald-700" title="Permission verified by GoanAds">
              <ShieldCheck className="size-3.5" /> Verified
            </span>
          ) : null}
        </div>
        <div className="mt-auto flex items-end justify-between gap-3 pt-5">
          <div>
            <p className="text-[11px] tracking-wide text-navy-400 uppercase">Package price</p>
            <p className="font-display text-xl font-semibold text-navy-950">
              {summary.price != null ? `${formatINR(summary.price)}` : "On request"}
              {summary.price != null ? <span className="text-sm font-normal text-navy-400"> /month</span> : null}
            </p>
          </div>
          <div className="flex flex-col items-end gap-2">
            {shelter.status !== "inactive" ? <AddToEnquiryButton item={shelterCartItem(shelter)} size="sm" /> : null}
            <Link href={href} className="inline-flex items-center gap-1 text-sm font-semibold text-navy-800 hover:text-gold-700">
              View details <ArrowRight className="size-4" />
            </Link>
          </div>
        </div>
      </div>
    </article>
  );
}
