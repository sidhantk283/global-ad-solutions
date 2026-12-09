"use client";

import L from "leaflet";
import { MapContainer, Marker, TileLayer, useMapEvents } from "react-leaflet";
import { MAP_ATTRIBUTION, MAP_TILE_URL } from "@/lib/env";

const icon = L.divIcon({
  className: "",
  iconSize: [26, 34],
  iconAnchor: [13, 32],
  html: `<svg viewBox="0 0 30 38" width="26" height="34"><path d="M15 37s12-12.6 12-22A12 12 0 0 0 3 15c0 9.4 12 22 12 22z" fill="#fc040c" stroke="#000000" stroke-width="2"/></svg>`,
});

function ClickHandler({ onPick }: { onPick: (lat: number, lng: number) => void }) {
  useMapEvents({
    click(e) {
      onPick(Number(e.latlng.lat.toFixed(6)), Number(e.latlng.lng.toFixed(6)));
    },
  });
  return null;
}

export default function LocationPicker({
  lat,
  lng,
  onPick,
}: {
  lat: number | null;
  lng: number | null;
  onPick: (lat: number, lng: number) => void;
}) {
  const hasPoint = lat != null && lng != null;
  return (
    <div className="h-72 overflow-hidden rounded-xl border border-navy-200">
      <MapContainer
        center={hasPoint ? [lat, lng] : [15.4, 73.95]}
        zoom={hasPoint ? 14 : 10}
        style={{ height: "100%", width: "100%" }}
      >
        <TileLayer attribution={MAP_ATTRIBUTION} url={MAP_TILE_URL} />
        <ClickHandler onPick={onPick} />
        {hasPoint ? <Marker position={[lat, lng]} icon={icon} /> : null}
      </MapContainer>
    </div>
  );
}
