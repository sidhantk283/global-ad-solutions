"use client";

import dynamic from "next/dynamic";
import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Crosshair } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, Field } from "@/components/ui/misc";
import { formatINR, formatNumber } from "@/lib/format";
import { parseLatLngFromMapsUrl } from "@/lib/geo";
import { PERMISSION_LABELS } from "@/lib/permissions";
import { HOARDING_STATUS_META } from "@/lib/status";
import { DISTRICTS, HOARDING_STATUSES, PERMISSION_STATUSES, type Hoarding, type HoardingStatus, type PermissionStatus } from "@/lib/types";
import { saveHoarding } from "./actions";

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
  visibility_notes: string;
  lat: string;
  lng: string;
  maps_url: string;
  width_ft: string;
  height_ft: string;
  illumination: string;
  lighting_timings: string;
  facing: string;
  monthly_price: string;
  gst_percent: string;
  discount_percent: string;
  campaign_price: string;
  other_charges: string;
  other_charges_note: string;
  additional_notes: string;
  permission_status: PermissionStatus;
  permission_number: string;
  permission_expiry: string;
  status: HoardingStatus;
  is_featured: boolean;
  is_published: boolean;
};

const str = (v: unknown) => (v == null ? "" : String(v));

function initialState(h?: Hoarding): FormState {
  return {
    code: str(h?.code),
    name: str(h?.name),
    description: str(h?.description),
    city: h?.city ?? "Goa",
    district: str(h?.district),
    area: str(h?.area),
    road: str(h?.road),
    address: str(h?.address),
    landmarks: str(h?.landmarks),
    visibility_notes: str(h?.visibility_notes),
    lat: str(h?.lat),
    lng: str(h?.lng),
    maps_url: str(h?.maps_url),
    width_ft: str(h?.width_ft),
    height_ft: str(h?.height_ft),
    illumination: h?.illumination ?? "Non-lit",
    lighting_timings: str(h?.lighting_timings),
    facing: str(h?.facing),
    monthly_price: str(h?.monthly_price),
    gst_percent: str(h?.gst_percent),
    discount_percent: str(h?.discount_percent),
    campaign_price: str(h?.campaign_price),
    other_charges: str(h?.other_charges),
    other_charges_note: str(h?.other_charges_note),
    additional_notes: str(h?.additional_notes),
    permission_status: h?.permission_status ?? "not_recorded",
    permission_number: str(h?.permission_number),
    permission_expiry: str(h?.permission_expiry),
    status: h?.status ?? "available",
    is_featured: h?.is_featured ?? false,
    is_published: h?.is_published ?? true,
  };
}

export function HoardingForm({
  hoarding,
  roads,
  defaultGst,
}: {
  hoarding?: Hoarding;
  roads: string[];
  defaultGst: number;
}) {
  const router = useRouter();
  const [form, setForm] = useState<FormState>(() => initialState(hoarding));
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  const set = <K extends keyof FormState>(key: K, value: FormState[K]) => setForm((f) => ({ ...f, [key]: value }));
  const text = (key: keyof FormState) => ({
    value: form[key] as string,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLTextAreaElement | HTMLSelectElement>) => set(key, e.target.value as never),
  });

  const area = Number(form.width_ft) * Number(form.height_ft);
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
      const res = await saveHoarding(hoarding?.id ?? null, form);
      if (!res.ok) {
        setMessage({ tone: "error", text: res.error });
        return;
      }
      setMessage({ tone: "success", text: "Saved." });
      if (!hoarding) router.push(`/admin/hoardings/${res.data!.id}?created=1`);
      else router.refresh();
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}

      <section className="card grid gap-5 p-6 sm:grid-cols-2">
        <h2 className="font-display text-lg font-semibold sm:col-span-2">Basics</h2>
        <Field
          label="Hoarding ID"
          htmlFor="code"
          hint={hoarding ? "Old links keep working if you change it" : "Leave blank to auto-generate (GAS-NG-001 / GAS-SG-001 by district)"}
        >
          <input id="code" className="input uppercase" placeholder="GAS-NG-001" {...text("code")} />
        </Field>
        <Field label="Name *" htmlFor="name">
          <input id="name" className="input" required placeholder="Panjim Patto Bridge Gantry" {...text("name")} />
        </Field>
        <Field label="Description" htmlFor="description" className="sm:col-span-2">
          <textarea id="description" rows={4} className="input" {...text("description")} />
        </Field>
        <Field label="Availability status" htmlFor="status">
          <select id="status" className="input" value={form.status} onChange={(e) => set("status", e.target.value as HoardingStatus)}>
            {HOARDING_STATUSES.map((s) => <option key={s} value={s}>{HOARDING_STATUS_META[s].label}</option>)}
          </select>
        </Field>
        <div className="flex items-end gap-6 pb-2">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.is_published} onChange={(e) => set("is_published", e.target.checked)} className="size-4 accent-navy-900" />
            Published on website
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.is_featured} onChange={(e) => set("is_featured", e.target.checked)} className="size-4 accent-navy-900" />
            Featured on homepage
          </label>
        </div>
      </section>

      <section className="card grid gap-5 p-6 sm:grid-cols-2 lg:grid-cols-4">
        <h2 className="font-display text-lg font-semibold sm:col-span-2 lg:col-span-4">Location</h2>
        <Field label="City" htmlFor="city"><input id="city" className="input" {...text("city")} /></Field>
        <Field label="District *" htmlFor="district">
          <select id="district" className="input" required {...text("district")}>
            <option value="">Select…</option>
            {DISTRICTS.map((d) => <option key={d}>{d}</option>)}
          </select>
        </Field>
        <Field label="Village / area" htmlFor="area"><input id="area" className="input" placeholder="Dhargalim" {...text("area")} /></Field>
        <Field label="Road / highway" htmlFor="road">
          <input id="road" list="roads" className="input" placeholder="NH-66" {...text("road")} />
          <datalist id="roads">{roads.map((r) => <option key={r} value={r} />)}</datalist>
        </Field>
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
        <Field label="Nearby landmarks" htmlFor="landmarks" className="sm:col-span-2">
          <textarea id="landmarks" rows={3} className="input" {...text("landmarks")} />
        </Field>
        <Field label="Road visibility notes" htmlFor="visibility_notes" className="sm:col-span-2">
          <textarea id="visibility_notes" rows={3} className="input" placeholder="Visible from 300m for traffic heading to Mapusa…" {...text("visibility_notes")} />
        </Field>
      </section>

      <section className="card grid gap-5 p-6 sm:grid-cols-2 lg:grid-cols-4">
        <h2 className="font-display text-lg font-semibold sm:col-span-2 lg:col-span-4">Size & media</h2>
        <Field label="Width (ft) *" htmlFor="width_ft"><input id="width_ft" type="number" step="0.01" min="0" required className="input" {...text("width_ft")} /></Field>
        <Field label="Height (ft) *" htmlFor="height_ft"><input id="height_ft" type="number" step="0.01" min="0" required className="input" {...text("height_ft")} /></Field>
        <Field label="Area" htmlFor="area_calc">
          <input id="area_calc" className="input" disabled value={Number.isFinite(area) && area > 0 ? `${formatNumber(area)} sq.ft` : "—"} />
        </Field>
        <Field label="Illumination" htmlFor="illumination">
          <select id="illumination" className="input" {...text("illumination")}>
            {["Non-lit", "Front-lit", "Back-lit", "Digital LED"].map((o) => <option key={o}>{o}</option>)}
          </select>
        </Field>
        <Field label="Lighting timings" htmlFor="lighting_timings" hint="Leave blank if not lit">
          <input id="lighting_timings" className="input" placeholder="6:30 pm – 11:00 pm" {...text("lighting_timings")} />
        </Field>
        <Field label="Facing / traffic direction" htmlFor="facing" className="sm:col-span-2 lg:col-span-3">
          <input id="facing" className="input" placeholder="Facing traffic towards Panjim" {...text("facing")} />
        </Field>
      </section>

      <section className="card grid gap-5 p-6 sm:grid-cols-2 lg:grid-cols-4">
        <h2 className="font-display text-lg font-semibold sm:col-span-2 lg:col-span-4">Pricing</h2>
        <Field label="Monthly price (₹) *" htmlFor="monthly_price"><input id="monthly_price" type="number" min="0" step="100" required className="input" {...text("monthly_price")} /></Field>
        <Field label="GST %" htmlFor="gst_percent" hint={`Blank = default (${defaultGst}%)`}><input id="gst_percent" type="number" min="0" max="100" step="0.01" className="input" {...text("gst_percent")} /></Field>
        <Field label="Discount %" htmlFor="discount_percent" hint="Blank = global discount"><input id="discount_percent" type="number" min="0" max="100" step="0.01" className="input" {...text("discount_percent")} /></Field>
        <Field label="Special campaign price (₹)" htmlFor="campaign_price" hint="Overrides price & discounts. Blank or 0 = none"><input id="campaign_price" type="number" min="0" step="100" className="input" {...text("campaign_price")} /></Field>
        <Field label="Other charges (₹, one-time)" htmlFor="other_charges" hint="e.g. printing & mounting. Blank = none">
          <input id="other_charges" type="number" min="0" step="100" className="input" {...text("other_charges")} />
        </Field>
        <Field label="What the other charges cover" htmlFor="other_charges_note" className="sm:col-span-1 lg:col-span-3">
          <input id="other_charges_note" className="input" placeholder="Flex printing and mounting" {...text("other_charges_note")} />
        </Field>
        {form.monthly_price ? (
          <p className="text-sm text-navy-500 sm:col-span-2 lg:col-span-4">
            List price {formatINR(Number(form.monthly_price))}/month
            {Number(form.campaign_price) > 0 ? ` · campaign price ${formatINR(Number(form.campaign_price))}` : ""}
            {form.discount_percent && !(Number(form.campaign_price) > 0) ? ` · ${form.discount_percent}% off` : ""}
            {Number(form.other_charges) > 0 ? ` · plus ${formatINR(Number(form.other_charges))} other charges` : ""}
          </p>
        ) : null}
      </section>

      <section className="card grid gap-5 p-6 sm:grid-cols-2 lg:grid-cols-4">
        <div className="sm:col-span-2 lg:col-span-4">
          <h2 className="font-display text-lg font-semibold">Permission</h2>
          <p className="mt-1 text-sm text-navy-500">
            Only an administrator can mark a permission as verified, from the hoarding page. Changing the status, number or expiry
            removes an existing verification.
          </p>
        </div>
        <Field label="Permission status" htmlFor="permission_status">
          <select id="permission_status" className="input" {...text("permission_status")}>
            {PERMISSION_STATUSES.map((s) => <option key={s} value={s}>{PERMISSION_LABELS[s]}</option>)}
          </select>
        </Field>
        <Field label="Permission / licence number" htmlFor="permission_number" className="lg:col-span-2">
          <input id="permission_number" className="input" placeholder="Municipal / panchayat permission no." {...text("permission_number")} />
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
          {pending ? "Saving…" : hoarding ? "Save changes" : "Create hoarding"}
        </Button>
      </div>
    </form>
  );
}
