"use client";

import dynamic from "next/dynamic";
import type { ComponentProps } from "react";
import { HOARDING_STATUS_META } from "@/lib/status";
import { PUBLIC_HOARDING_STATUSES } from "@/lib/types";
import type LeafletMapComponent from "./leaflet-map";

export type { MapPoint } from "./leaflet-map";

const LeafletMap = dynamic(() => import("./leaflet-map"), { ssr: false, loading: () => null });

/** Reserves the map's final height while Leaflet loads so the page doesn't jump. */
export function HoardingMap(props: ComponentProps<typeof LeafletMapComponent>) {
  return (
    <div className="rounded-2xl bg-navy-50" style={{ minHeight: props.height ?? 520 }}>
      <LeafletMap {...props} />
    </div>
  );
}

export function MapLegend() {
  return (
    <div className="flex flex-wrap gap-4 text-xs text-navy-600">
      {PUBLIC_HOARDING_STATUSES.map((s) => (
        <span key={s} className="inline-flex items-center gap-1.5">
          <span className="size-2.5 rounded-full" style={{ backgroundColor: HOARDING_STATUS_META[s].color }} />
          {HOARDING_STATUS_META[s].label}
        </span>
      ))}
    </div>
  );
}
