"use client";

import { useEffect, useMemo } from "react";
import L from "leaflet";
import { MapContainer, Marker, Popup, TileLayer, useMap } from "react-leaflet";
import { MAP_ATTRIBUTION, MAP_TILE_URL } from "@/lib/env";
import { HOARDING_STATUS_META } from "@/lib/status";
import type { HoardingStatus } from "@/lib/types";

export interface MapPoint {
  id: string;
  code: string;
  name: string;
  lat: number;
  lng: number;
  status: HoardingStatus;
  subtitle?: string;
  href?: string;
  label?: string;
}

const GOA_CENTER: [number, number] = [15.4, 73.95];

function pinIcon(status: HoardingStatus, label?: string) {
  const color = HOARDING_STATUS_META[status].color;
  return L.divIcon({
    className: "",
    iconSize: [30, 38],
    iconAnchor: [15, 36],
    popupAnchor: [0, -32],
    html: `<div style="position:relative;width:30px;height:38px">
      <svg viewBox="0 0 30 38" width="30" height="38"><path d="M15 37s12-12.6 12-22A12 12 0 0 0 3 15c0 9.4 12 22 12 22z" fill="${color}" stroke="#fff" stroke-width="2"/></svg>
      <span style="position:absolute;top:7px;left:0;width:30px;text-align:center;font:600 10px/14px system-ui;color:#fff">${label ?? ""}</span>
    </div>`,
  });
}

/** Leaflet measures its container once; re-measure when layout changes so tiles fill the whole box. */
function AutoResize() {
  const map = useMap();
  useEffect(() => {
    const observer = new ResizeObserver(() => map.invalidateSize());
    observer.observe(map.getContainer());
    return () => observer.disconnect();
  }, [map]);
  return null;
}

function FitBounds({ points }: { points: MapPoint[] }) {
  const map = useMap();
  useEffect(() => {
    if (points.length === 0) return;
    if (points.length === 1) {
      map.setView([points[0].lat, points[0].lng], 14);
      return;
    }
    map.fitBounds(L.latLngBounds(points.map((p) => [p.lat, p.lng])), { padding: [40, 40], maxZoom: 14 });
  }, [map, points]);
  return null;
}

export default function LeafletMap({
  points,
  height = 520,
  renderPopup,
  zoom = 10,
}: {
  points: MapPoint[];
  height?: number | string;
  renderPopup?: (p: MapPoint) => React.ReactNode;
  zoom?: number;
}) {
  const valid = useMemo(() => points.filter((p) => Number.isFinite(p.lat) && Number.isFinite(p.lng)), [points]);

  return (
    <div className="overflow-hidden rounded-2xl border border-navy-100" style={{ height }}>
      <MapContainer center={GOA_CENTER} zoom={zoom} scrollWheelZoom={false} style={{ height: "100%", width: "100%" }}>
        <TileLayer attribution={MAP_ATTRIBUTION} url={MAP_TILE_URL} />
        <AutoResize />
        <FitBounds points={valid} />
        {valid.map((p) => (
          <Marker key={p.id} position={[p.lat, p.lng]} icon={pinIcon(p.status, p.label)}>
            <Popup>
              {renderPopup ? (
                renderPopup(p)
              ) : (
                <div className="min-w-44">
                  <p className="text-[11px] font-semibold tracking-wide text-gold-700">{p.code}</p>
                  <p className="font-semibold text-navy-950">{p.name}</p>
                  {p.subtitle ? <p className="text-xs text-navy-500">{p.subtitle}</p> : null}
                  <p className="mt-1 text-xs font-medium" style={{ color: HOARDING_STATUS_META[p.status].color }}>
                    {HOARDING_STATUS_META[p.status].label}
                  </p>
                  {p.href ? (
                    <a href={p.href} className="mt-2 inline-block text-xs font-semibold text-navy-800 underline">
                      View details →
                    </a>
                  ) : null}
                </div>
              )}
            </Popup>
          </Marker>
        ))}
      </MapContainer>
    </div>
  );
}
