"use client";

import Link from "next/link";
import { useMemo, useState } from "react";
import { StatusSelect } from "@/components/admin/status-select";
import { HoardingMap, MapLegend, type MapPoint } from "@/components/map/hoarding-map";
import { HoardingStatusBadge } from "@/components/ui/badges";
import { formatINR } from "@/lib/format";
import { HOARDING_STATUS_META } from "@/lib/status";
import { HOARDING_STATUSES, type HoardingStatus } from "@/lib/types";

export interface AdminMapRow {
  id: string;
  code: string;
  name: string;
  district: string;
  road: string;
  lat: number | null;
  lng: number | null;
  status: HoardingStatus;
  monthly_price: number;
}

export function AdminMap({ rows, canEdit }: { rows: AdminMapRow[]; canEdit: boolean }) {
  const [status, setStatus] = useState<HoardingStatus | "">("");
  const [district, setDistrict] = useState("");
  const [road, setRoad] = useState("");

  const districts = useMemo(() => [...new Set(rows.map((r) => r.district).filter(Boolean))].sort(), [rows]);
  const roads = useMemo(() => [...new Set(rows.map((r) => r.road).filter(Boolean))].sort(), [rows]);
  const filtered = rows.filter((r) => (!status || r.status === status) && (!district || r.district === district) && (!road || r.road === road));
  const byId = new Map(rows.map((r) => [r.id, r]));

  const points: MapPoint[] = filtered
    .filter((r) => r.lat != null && r.lng != null)
    .map((r) => ({ id: r.id, code: r.code, name: r.name, lat: r.lat!, lng: r.lng!, status: r.status }));

  const counts = HOARDING_STATUSES.map((s) => ({ s, n: filtered.filter((r) => r.status === s).length }));

  return (
    <div className="space-y-4">
      <div className="card flex flex-wrap items-end gap-3 p-4">
        <select value={status} onChange={(e) => setStatus(e.target.value as HoardingStatus | "")} className="input w-auto" aria-label="Status">
          <option value="">All statuses</option>
          {HOARDING_STATUSES.map((s) => <option key={s} value={s}>{HOARDING_STATUS_META[s].label}</option>)}
        </select>
        <select value={district} onChange={(e) => setDistrict(e.target.value)} className="input w-auto" aria-label="District">
          <option value="">All districts</option>
          {districts.map((d) => <option key={d}>{d}</option>)}
        </select>
        <select value={road} onChange={(e) => setRoad(e.target.value)} className="input w-auto" aria-label="Road">
          <option value="">All roads</option>
          {roads.map((r) => <option key={r}>{r}</option>)}
        </select>
        <div className="ml-auto flex flex-wrap gap-2 text-xs">
          {counts.map(({ s, n }) => (
            <span key={s} className="rounded-full bg-navy-50 px-2.5 py-1">
              <span className="mr-1 inline-block size-2 rounded-full" style={{ backgroundColor: HOARDING_STATUS_META[s].color }} />
              {HOARDING_STATUS_META[s].label}: <b>{n}</b>
            </span>
          ))}
        </div>
      </div>
      <MapLegend />
      <HoardingMap
        points={points}
        height={640}
        renderPopup={(p) => {
          const r = byId.get(p.id)!;
          return (
            <div className="min-w-52 space-y-2">
              <div>
                <p className="text-[11px] font-semibold text-gold-700">{r.code}</p>
                <p className="font-semibold text-navy-950">{r.name}</p>
                <p className="text-xs text-navy-500">{[r.district, r.road].filter(Boolean).join(" · ")} · {formatINR(r.monthly_price)}/mo</p>
              </div>
              {canEdit ? <StatusSelect id={r.id} status={r.status} /> : <HoardingStatusBadge status={r.status} />}
              <Link href={`/admin/hoardings/${r.id}`} className="block text-xs font-semibold text-navy-800 underline">Edit hoarding →</Link>
            </div>
          );
        }}
      />
      {filtered.length > points.length ? (
        <p className="text-xs text-amber-700">{filtered.length - points.length} hoarding(s) have no coordinates and are not shown. Add lat/lng on the edit page.</p>
      ) : null}
    </div>
  );
}
