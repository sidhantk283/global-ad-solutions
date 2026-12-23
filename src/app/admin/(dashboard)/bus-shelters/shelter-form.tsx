"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Crosshair } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, Field } from "@/components/ui/misc";
import { parseLatLngFromMapsUrl } from "@/lib/geo";
import { PERMISSION_LABELS } from "@/lib/permissions";
import { HOARDING_STATUS_META } from "@/lib/status";
import { DISTRICTS, PERMISSION_STATUSES, SHELTER_STATUSES, type BusShelter, type PermissionStatus, type ShelterStatus } from "@/lib/types";
import { saveShelter } from "./actions";

const LocationPicker = dynamic(() => import("@/components/map/location-picker"), {
  ssr: false,
  loading: () => <div className="h-72 animate-pulse rounded-xl bg-navy-50" />,
});

type FormState = {
  code: string;
  name: string;
  description: string;
  city: string;
  district: string;
  area: string;
  road: string;
  address: string;
  landmarks: string;
  route_info: string;
  facing: string;
  visibility_notes: string;
  lat: string;
  lng: string;
  maps_url: string;
  illumination: string;
  lighting_timings: string;
  front_width_ft: string;
  front_height_ft: string;
  side_width_ft: string;
  side_height_ft: string;
  back_width_ft: string;
  back_height_ft: string;
  monthly_price: string;
  other_charges: string;
  other_charges_note: string;
  additional_notes: string;
  permission_status: PermissionStatus;
  permission_number: string;
  permission_expiry: string;
  status: ShelterStatus;
  is_featured: boolean;
  is_published: boolean;
};

const str = (v: unknown) => (v == null ? "" : String(v));

function initialState(s?: BusShelter): FormState {
  return {
    code: str(s?.code),
    name: str(s?.name),
    description: str(s?.description),
    city: s?.city ?? "Goa",
    district: str(s?.district),
    area: str(s?.area),
    road: str(s?.road),
    address: str(s?.address),
    landmarks: str(s?.landmarks),
    route_info: str(s?.route_info),
    facing: str(s?.facing),
    visibility_notes: str(s?.visibility_notes),
    lat: str(s?.lat),
    lng: str(s?.lng),
    maps_url: str(s?.maps_url),
    illumination: s?.illumination ?? "Non-lit",
    lighting_timings: str(s?.lighting_timings),
    front_width_ft: str(s?.front_width_ft),
    front_height_ft: str(s?.front_height_ft),
    side_width_ft: str(s?.side_width_ft),
    side_height_ft: str(s?.side_height_ft),
    back_width_ft: str(s?.back_width_ft),
    back_height_ft: str(s?.back_height_ft),
    monthly_price: str(s?.monthly_price),
    other_charges: str(s?.other_charges),
    other_charges_note: str(s?.other_charges_note),
    additional_notes: str(s?.additional_notes),
    permission_status: s?.permission_status ?? "not_recorded",
    permission_number: str(s?.permission_number),
    permission_expiry: str(s?.permission_expiry),
    status: s?.status ?? "available",
    is_featured: s?.is_featured ?? false,
    is_published: s?.is_published ?? true,
  };
}

export function ShelterForm({ shelter }: { shelter?: BusShelter }) {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(() => initialState(shelter));
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));
  const text = (key: keyof FormState) => ({
    value: form[key] as string,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => set(key, e.target.value as never),
  });

  const lat = form.lat === "" ? null : Number(form.lat);
  const lng = form.lng === "" ? null : Number(form.lng);

  function extractFromUrl() {
    const point = parseLatLngFromMapsUrl(form.maps_url);
    if (point) setForm((f) => ({ ...f, lat: String(point.lat), lng: String(point.lng) }));
    else setMessage({ tone: "error", text: "Couldn't find coordinates in that link. Click the map instead." });
  }

  function onSubmit(e: React.FormEvent) {
    e.preventDefault();
    setMessage(null);
    startTransition(async () => {
      const res = await saveShelter(shelter?.id ?? null, form);
      if (!res.ok) {
        setMessage({ tone: "error", text: res.error });
        return;
      }
      setMessage({ tone: "success", text: "Saved." });
      if (!shelter) router.push(`/admin/bus-shelters/${res.data!.id}?created=1`);
      else router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}

      <section className="card grid gap-5 p-6 sm:grid-cols-2">
        <h2 className="font-display text-lg font-semibold sm:col-span-2">{shelter ? "Shelter details" : "Basics"}</h2>
        <Field label="Shelter ID" htmlFor="code" hint={shelter ? "Old links keep working if you change it" : "Leave blank to auto-generate (GAS-BS-001)"}>
          <input id="code" className="input uppercase" placeholder="GAS-BS-001" {...text("code")} />
        </Field>
        <Field label="Bus stop name *" htmlFor="name">
          <input id="name" className="input" required placeholder="Porvorim O Coqueiro bus stop" {...text("name")} />
        </Field>
        <Field label="Description" htmlFor="description" className="sm:col-span-2">
          <textarea id="description" rows={3} className="input" {...text("description")} />
        </Field>
        <Field label="Availability" htmlFor="status" hint="Inactive hides the bus stop from the website">
          <select id="status" className="input" value={form.status} onChange={(e) => set("status", e.target.value as ShelterStatus)}>
            {SHELTER_STATUSES.map((s) => <option key={s} value={s}>{HOARDING_STATUS_META[s].label}</option>)}
          </select>
        </Field>
        <div className="flex items-end gap-6 pb-2">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.is_published} onChange={(e) => set("is_published", e.target.checked)} className="size-4 accent-navy-900" />
            Published on website
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.is_featured} onChange={(e) => set("is_featured", e.target.checked)} className="size-4 accent-navy-900" />
            Featured
          </label>
        </div>
      </section>

      <section className="card grid gap-5 p-6 sm:grid-cols-2 lg:grid-cols-4">
        <h2 className="font-display text-lg font-semibold sm:col-span-2 lg:col-span-4">Location & route</h2>
        <Field label="City" htmlFor="city"><input id="city" className="input" {...text("city")} /></Field>
        <Field label="District *" htmlFor="district">
          <select id="district" className="input" required {...text("district")}>
            <option value="">Select…</option>
            {DISTRICTS.map((d) => <option key={d}>{d}</option>)}
          </select>
        </Field>
        <Field label="Village / area" htmlFor="area"><input id="area" className="input" placeholder="Porvorim" {...text("area")} /></Field>
        <Field label="Road / highway" htmlFor="road"><input id="road" className="input" placeholder="NH-66" {...text("road")} /></Field>
        <Field label="Full address" htmlFor="address" className="sm:col-span-2 lg:col-span-4">
          <input id="address" className="input" {...text("address")} />
        </Field>
        <Field label="Google Maps link" htmlFor="maps_url" className="sm:col-span-2 lg:col-span-2">
          <div className="flex gap-2">
            <input id="maps_url" type="url" className="input" placeholder="https://maps.google.com/…" {...text("maps_url")} />
            <Button type="button" variant="outline" onClick={extractFromUrl} title="Extract coordinates from link">
              <Crosshair className="size-4" />
            </Button>
          </div>
        </Field>
        <Field label="Latitude" htmlFor="lat"><input id="lat" type="number" step="any" className="input" {...text("lat")} /></Field>
        <Field label="Longitude" htmlFor="lng"><input id="lng" type="number" step="any" className="input" {...text("lng")} /></Field>
        <div className="sm:col-span-2 lg:col-span-4">
          <p className="label">Pin location (click the map)</p>
          <LocationPicker lat={lat} lng={lng} onPick={(la, ln) => setForm((f) => ({ ...f, lat: String(la), lng: String(ln) }))} />
        </div>
        <Field label="Bus routes / route information" htmlFor="route_info" className="sm:col-span-2">
          <textarea id="route_info" rows={3} className="input" placeholder="Panjim – Mapusa express and local buses, every 10 minutes…" {...text("route_info")} />
        </Field>
        <Field label="Traffic direction" htmlFor="facing" className="sm:col-span-2">
          <input id="facing" className="input" placeholder="Traffic heading towards Mapusa" {...text("facing")} />
        </Field>
        <Field label="Nearby landmarks" htmlFor="landmarks" className="sm:col-span-2">
          <textarea id="landmarks" rows={3} className="input" {...text("landmarks")} />
        </Field>
        <Field label="Visibility notes" htmlFor="visibility_notes" className="sm:col-span-2">
          <textarea id="visibility_notes" rows={3} className="input" placeholder="Front face visible from 200m for southbound traffic…" {...text("visibility_notes")} />
        </Field>
      </section>

      <section className="card grid gap-5 p-6 sm:grid-cols-2 lg:grid-cols-4">
        <h2 className="font-display text-lg font-semibold sm:col-span-2 lg:col-span-4">Display sizes</h2>
        <p className="text-sm text-navy-500 sm:col-span-2 lg:col-span-4">
          Enter width × height in feet. Leave a face blank if this bus stop does not have that display.
        </p>
        <Field label="Front display width (ft)" htmlFor="front_width_ft">
          <input id="front_width_ft" type="number" step="0.01" min="0" className="input" {...text("front_width_ft")} />
        </Field>
        <Field label="Front display height (ft)" htmlFor="front_height_ft">
          <input id="front_height_ft" type="number" step="0.01" min="0" className="input" {...text("front_height_ft")} />
        </Field>
        <Field label="Side display width (ft)" htmlFor="side_width_ft">
          <input id="side_width_ft" type="number" step="0.01" min="0" className="input" {...text("side_width_ft")} />
        </Field>
        <Field label="Side display height (ft)" htmlFor="side_height_ft">
          <input id="side_height_ft" type="number" step="0.01" min="0" className="input" {...text("side_height_ft")} />
        </Field>
        <Field label="Back panel width (ft)" htmlFor="back_width_ft">
          <input id="back_width_ft" type="number" step="0.01" min="0" className="input" {...text("back_width_ft")} />
        </Field>
        <Field label="Back panel height (ft)" htmlFor="back_height_ft">
          <input id="back_height_ft" type="number" step="0.01" min="0" className="input" {...text("back_height_ft")} />
        </Field>
        <Field label="Lighting" htmlFor="illumination">
          <select id="illumination" className="input" {...text("illumination")}>
            {["Non-lit", "Lit", "Back-lit", "Front-lit"].map((o) => <option key={o}>{o}</option>)}
          </select>
        </Field>
        <Field label="Lighting timings" htmlFor="lighting_timings" hint="Leave blank if not lit">
          <input id="lighting_timings" className="input" placeholder="6:30 pm – 11:00 pm" {...text("lighting_timings")} />
        </Field>
      </section>

      <section className="card grid gap-5 p-6 sm:grid-cols-2 lg:grid-cols-4">
        <h2 className="font-display text-lg font-semibold sm:col-span-2 lg:col-span-4">Pricing</h2>
        <Field label="Bus stop price (₹) *" htmlFor="monthly_price" hint="One total price for the whole advertising package">
          <input id="monthly_price" type="number" min="0" step="100" required className="input" {...text("monthly_price")} />
        </Field>
        <Field label="Other charges (₹, one-time)" htmlFor="other_charges" hint="Shelter-wide, e.g. permission fee. Blank = none">
          <input id="other_charges" type="number" min="0" step="100" className="input" {...text("other_charges")} />
        </Field>
        <Field label="What the other charges cover" htmlFor="other_charges_note" className="sm:col-span-2">
          <input id="other_charges_note" className="input" placeholder="Panchayat fee" {...text("other_charges_note")} />
        </Field>
      </section>

      <section className="card grid gap-5 p-6 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-4">
          <h2 className="font-display text-lg font-semibold">Permission</h2>
          <p className="mt-1 text-sm text-navy-500">
            Only an administrator can mark a permission as verified, from the shelter page. Changing the status, number or expiry
            removes an existing verification.
          </p>
        </div>
        <Field label="Permission status" htmlFor="permission_status">
          <select id="permission_status" className="input" {...text("permission_status")}>
            {PERMISSION_STATUSES.map((s) => <option key={s} value={s}>{PERMISSION_LABELS[s]}</option>)}
          </select>
        </Field>
        <Field label="Permission / licence number" htmlFor="permission_number" className="lg:col-span-2">
          <input id="permission_number" className="input" placeholder="Municipal / panchayat / KTC permission no." {...text("permission_number")} />
        </Field>
        <Field label="Valid until" htmlFor="permission_expiry">
          <input id="permission_expiry" type="date" className="input" {...text("permission_expiry")} />
        </Field>
      </section>

      <section className="card p-6">
        <Field label="Additional notes (shown on the website)" htmlFor="additional_notes">
          <textarea id="additional_notes" rows={3} className="input" placeholder="Minimum booking 3 months; artwork to be supplied by the client…" {...text("additional_notes")} />
        </Field>
      </section>

      <div className="sticky bottom-4 flex justify-end">
        <Button type="submit" size="lg" disabled={pending} className="shadow-lg">
          {pending ? "Saving…" : shelter ? "Save shelter details" : "Create bus shelter"}
        </Button>
      </div>
    </form>
  );
}
