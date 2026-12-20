import Image from "next/image";
import Link from "next/link";
import { MapPin, Maximize2, ShieldCheck } from "lucide-react";
import { HoardingStatusBadge } from "@/components/ui/badges";
import { formatINR, formatNumber, formatSize, todayISO } from "@/lib/format";
import { locationLabel, primaryPhoto, toCartItem } from "@/lib/hoarding-view";
import { isPermissionVerified } from "@/lib/permissions";
import { effectiveMonthlyRate, hasDiscount } from "@/lib/pricing";
import type { AppSettings, HoardingWithPhotos } from "@/lib/types";
import { AddToEnquiryButton } from "./cart-button";

export function PhotoPlaceholder({ label }: { label?: string }) {
  return (
    <div className="flex h-full w-full items-center justify-center bg-gradient-to-br from-navy-800 to-navy-950">
      <span className="font-display text-sm tracking-wide text-gold-500">{label ?? "Photo coming soon"}</span>
    </div>
  );
}

export function HoardingCard({ hoarding, settings }: { hoarding: HoardingWithPhotos; settings: AppSettings }) {
  const photo = primaryPhoto(hoarding);
  const rate = effectiveMonthlyRate(hoarding, settings);
  const href = `/hoardings/${hoarding.code}`;

  return (
    <article className="card group flex flex-col overflow-hidden transition hover:-translate-y-0.5 hover:shadow-xl">
      <Link href={href} className="relative block aspect-[4/3] overflow-hidden bg-navy-100">
        {photo ? (
          <Image
            src={photo}
            alt={`${hoarding.name} billboard`}
            fill
            sizes="(min-width: 1024px) 33vw, (min-width: 640px) 50vw, 100vw"
            className="object-cover transition duration-500 group-hover:scale-105"
          />
        ) : (
          <PhotoPlaceholder label={hoarding.code} />
        )}
        <div className="absolute top-3 left-3 rounded-md bg-navy-950/85 px-2 py-1 text-[11px] font-semibold tracking-wider text-gold-500">
          {hoarding.code}
        </div>
        <div className="absolute top-3 right-3">
          <HoardingStatusBadge status={hoarding.status} className="bg-white/95" />
        </div>
      </Link>
      <div className="flex flex-1 flex-col p-5">
        <p className="text-[11px] font-semibold tracking-wide text-navy-400 uppercase">Hoarding / billboard</p>
        <Link href={href}>
          <h3 className="font-display text-lg font-semibold text-navy-950 group-hover:text-navy-700">{hoarding.name}</h3>
        </Link>
        <p className="mt-1 flex items-center gap-1.5 text-sm text-navy-500">
          <MapPin className="size-3.5 text-gold-600" />
          {locationLabel(hoarding)}
          {hoarding.road ? <span className="text-navy-300">· {hoarding.road}</span> : null}
        </p>
        <div className="mt-4 flex items-center gap-4 text-sm text-navy-700">
          <span className="inline-flex items-center gap-1.5">
            <Maximize2 className="size-3.5 text-navy-400" />
            {formatSize(hoarding.width_ft, hoarding.height_ft)}
          </span>
          <span className="text-navy-400">{formatNumber(hoarding.area_sqft)} sq.ft</span>
          {isPermissionVerified(hoarding, todayISO()) ? (
            <span className="ml-auto inline-flex items-center gap-1 text-xs font-medium text-emerald-700" title="Permission verified by GoanAds">
              <ShieldCheck className="size-3.5" /> Verified
            </span>
          ) : null}
        </div>
        <div className="mt-auto flex items-end justify-between gap-3 pt-5">
          <div>
            <p className="text-[11px] tracking-wide text-navy-400 uppercase">Per month</p>
            <p className="font-display text-xl font-semibold text-navy-950">
              {formatINR(rate)}
              {hasDiscount(hoarding, settings) ? (
                <span className="ml-2 text-xs font-normal text-navy-400 line-through">{formatINR(hoarding.monthly_price)}</span>
              ) : null}
            </p>
          </div>
          <AddToEnquiryButton item={toCartItem(hoarding, settings)} size="sm" />
        </div>
      </div>
    </article>
  );
}
