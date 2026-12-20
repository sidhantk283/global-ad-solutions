import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ArrowLeft, Check, ExternalLink, Lightbulb, MapPin, MessageCircle, ShieldCheck } from "lucide-react";
import { HoardingMap } from "@/components/map/hoarding-map";
import { AddToEnquiryButton } from "@/components/public/cart-button";
import { PhotoGallery } from "@/components/public/photo-gallery";
import { ShelterCard } from "@/components/public/shelter-card";
import { HoardingStatusBadge } from "@/components/ui/badges";
import { ButtonLink, buttonClass } from "@/components/ui/button";
import { DetailRow } from "@/components/ui/misc";
import { BRAND } from "@/lib/brand";
import { getShelterByCode, listShelters } from "@/lib/data/shelters";
import { distanceKm } from "@/lib/data/hoardings";
import { getSettings } from "@/lib/data/settings";
import { formatDate, formatINR, formatNumber, formatSize, todayISO } from "@/lib/format";
import { googleMapsUrl } from "@/lib/hoarding-view";
import { isPermissionVerified, permissionState } from "@/lib/permissions";
import {
  PHOTO_VIEW_LABELS,
  effectivePanelStatus,
  isPackageAvailable,
  livePackages,
  livePanels,
  oneTimeCharges,
  packageArea,
  packageCartItem,
  packagePanels,
  panelCartItem,
  panelLabel,
  publicPanels,
  shelterCoverPhoto,
  shelterLocation,
  summariseShelter,
} from "@/lib/shelters";
import { whatsappLink } from "@/lib/whatsapp";

export async function generateMetadata({ params }: PageProps<"/bus-shelter-advertising/[code]">): Promise<Metadata> {
  const { code } = await params;
  const s = await getShelterByCode(code);
  if (!s) return { title: "Bus shelter not found" };
  const photo = shelterCoverPhoto(s);
  return {
    title: `${s.name} bus shelter (${s.code}) – ${shelterLocation(s)}`,
    description: `Bus shelter advertising at ${s.address || shelterLocation(s)}, Goa. ${s.description}`.slice(0, 160),
    alternates: { canonical: `/bus-shelter-advertising/${s.code}` },
    openGraph: photo ? { images: [{ url: photo }] } : undefined,
  };
}

export default async function ShelterDetailPage({ params }: PageProps<"/bus-shelter-advertising/[code]">) {
  const { code } = await params;
  const shelter = await getShelterByCode(code);
  if (!shelter || !shelter.is_published || shelter.archived_at || shelter.status === "inactive") notFound();
  if (shelter.code !== code) permanentRedirect(`/bus-shelter-advertising/${shelter.code}`);

  const [settings, all] = await Promise.all([getSettings(), listShelters()]);
  const today = todayISO();
  const summary = summariseShelter(shelter);
  const panels = publicPanels(shelter);
  const allPanels = livePanels(shelter);
  const packages = livePackages(shelter).filter((k) => packagePanels(k, allPanels).length);
  const verified = isPermissionVerified(shelter, today);
  const permState = permissionState(shelter, today);
  const mapsUrl = googleMapsUrl(shelter);
  const photos = shelter.bus_shelter_photos.map((p) => ({
    ...p,
    kind: p.view === "night" ? "night" : "day",
    badge: p.panel_id ? panelLabel(allPanels.find((x) => x.id === p.panel_id) ?? { face: "other", label: "" }) : PHOTO_VIEW_LABELS[p.view],
  }));

  const nearby =
    shelter.lat != null && shelter.lng != null
      ? all
          .filter((s) => s.id !== shelter.id && s.lat != null && s.lng != null)
          .map((s) => ({ s, d: distanceKm({ lat: shelter.lat!, lng: shelter.lng! }, { lat: s.lat!, lng: s.lng! }) }))
          .sort((a, b) => a.d - b.d)
          .slice(0, 3)
          .map((x) => x.s)
      : all.filter((s) => s.id !== shelter.id && s.district === shelter.district).slice(0, 3);

  const waText = `Hello ${BRAND.name}, I'd like to know about advertising on bus shelter ${shelter.code} – ${shelter.name} (${shelterLocation(shelter)}).`;

  return (
    <div className="container-page py-10">
      <Link href="/bus-shelter-advertising" className="inline-flex items-center gap-1 text-sm text-navy-500 hover:text-navy-900">
        <ArrowLeft className="size-4" /> All bus shelters
      </Link>

      <div className="mt-6 grid gap-10 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-10">
          <PhotoGallery photos={photos} alt={`${shelter.name} bus shelter`} />

          <section id="panels" className="scroll-mt-24">
            <h2 className="font-display text-2xl font-semibold">Advertising panels</h2>
            <p className="mt-1 text-sm text-navy-500">Pick individual faces, or a package below. Prices are per month and exclude GST.</p>
            {panels.length === 0 ? (
              <p className="mt-4 text-sm text-navy-500">Panel details coming soon. Ask us on WhatsApp.</p>
            ) : (
              <div className="mt-4 overflow-x-auto rounded-2xl border border-navy-100 bg-white">
                <table className="table-base">
                  <thead>
                    <tr><th>Face</th><th>Size</th><th className="text-right">Monthly</th><th className="text-right">One-time</th><th>Availability</th><th /></tr>
                  </thead>
                  <tbody>
                    {panels.map((p) => {
                      const status = effectivePanelStatus(shelter, p);
                      return (
                        <tr key={p.id}>
                          <td>
                            <p className="font-semibold">{panelLabel(p)}</p>
                            {p.backlit ? <p className="inline-flex items-center gap-1 text-xs text-navy-500"><Lightbulb className="size-3" /> Backlit</p> : null}
                          </td>
                          <td className="whitespace-nowrap text-navy-600">
                            {formatSize(p.width_ft, p.height_ft)}
                            <span className="block text-xs text-navy-400">{formatNumber(p.area_sqft)} sq.ft</span>
                          </td>
                          <td className="text-right font-medium whitespace-nowrap">{p.sold_individually ? formatINR(p.monthly_price) : "—"}</td>
                          <td className="text-right text-xs whitespace-nowrap text-navy-500">{oneTimeCharges(p) ? formatINR(oneTimeCharges(p)) : "—"}</td>
                          <td><HoardingStatusBadge status={status} /></td>
                          <td className="text-right">
                            {!p.sold_individually ? (
                              <span className="text-xs text-navy-400">Package only</span>
                            ) : status === "inactive" ? null : (
                              <AddToEnquiryButton item={panelCartItem(shelter, p)} size="sm" />
                            )}
                          </td>
                        </tr>
                      );
                    })}
                  </tbody>
                </table>
              </div>
            )}
            <p className="mt-2 text-xs text-navy-400">One-time charges cover installation and printing where they apply.</p>
          </section>

          {packages.length ? (
            <section>
              <h2 className="font-display text-2xl font-semibold">Packages</h2>
              <div className="mt-4 grid gap-4 sm:grid-cols-2">
                {packages.map((k) => {
                  const included = packagePanels(k, allPanels);
                  const available = isPackageAvailable(shelter, k, allPanels);
                  return (
                    <div key={k.id} className="card flex flex-col p-5">
                      <div className="flex items-start justify-between gap-3">
                        <h3 className="font-display text-lg font-semibold">{k.name}</h3>
                        {available ? (
                          <HoardingStatusBadge status="available" />
                        ) : (
                          <span className="rounded-full bg-amber-50 px-2.5 py-0.5 text-xs font-medium whitespace-nowrap text-amber-800 ring-1 ring-amber-600/20 ring-inset">
                            Partly taken
                          </span>
                        )}
                      </div>
                      {k.description ? <p className="mt-1 text-sm text-navy-600">{k.description}</p> : null}
                      <ul className="mt-3 space-y-1 text-sm text-navy-700">
                        {included.map((p) => (
                          <li key={p.id} className="flex items-center gap-1.5"><Check className="size-3.5 text-emerald-600" /> {panelLabel(p)} · {formatSize(p.width_ft, p.height_ft)}</li>
                        ))}
                      </ul>
                      <p className="mt-2 text-xs text-navy-500">{formatNumber(packageArea(k, allPanels))} sq.ft in total{oneTimeCharges(k) ? ` · ${formatINR(oneTimeCharges(k))} one-time` : ""}</p>
                      {!available ? <p className="mt-1 text-xs text-navy-500">Some of these faces aren&rsquo;t free right now; you can still ask about later dates.</p> : null}
                      <div className="mt-auto flex items-end justify-between gap-3 pt-4">
                        <p className="font-display text-xl font-semibold">{formatINR(k.monthly_price)}<span className="text-sm font-normal text-navy-400"> /month</span></p>
                        <AddToEnquiryButton item={packageCartItem(shelter, k)} size="sm" />
                      </div>
                    </div>
                  );
                })}
              </div>
            </section>
          ) : null}

          <section>
            <h2 className="font-display text-2xl font-semibold">About this shelter</h2>
            <p className="mt-3 leading-relaxed whitespace-pre-line text-navy-700">{shelter.description || "Details coming soon."}</p>
            <div className="mt-6 grid gap-6 sm:grid-cols-2">
              <div className="card p-5">
                <p className="eyebrow">Route & traffic</p>
                <p className="mt-2 text-sm whitespace-pre-line text-navy-700">
                  {[shelter.route_info, shelter.facing && `Traffic direction: ${shelter.facing}`].filter(Boolean).join("\n") || "—"}
                </p>
              </div>
              <div className="card p-5">
                <p className="eyebrow">Visibility & landmarks</p>
                <p className="mt-2 text-sm whitespace-pre-line text-navy-700">
                  {[shelter.visibility_notes, shelter.landmarks && `Landmarks: ${shelter.landmarks}`].filter(Boolean).join("\n") || "—"}
                </p>
              </div>
            </div>
            {shelter.additional_notes ? (
              <div className="card mt-6 p-5">
                <p className="eyebrow">Additional notes</p>
                <p className="mt-2 text-sm whitespace-pre-line text-navy-700">{shelter.additional_notes}</p>
              </div>
            ) : null}
          </section>

          {shelter.lat != null && shelter.lng != null ? (
            <section>
              <div className="mb-4 flex items-center justify-between">
                <h2 className="font-display text-2xl font-semibold">Location</h2>
                {mapsUrl ? (
                  <a href={mapsUrl} target="_blank" rel="noopener noreferrer" className="inline-flex items-center gap-1 text-sm font-semibold text-navy-800 hover:text-gold-700">
                    Open in Google Maps <ExternalLink className="size-3.5" />
                  </a>
                ) : null}
              </div>
              <HoardingMap
                height={360}
                points={[{ id: shelter.id, code: shelter.code, name: shelter.name, lat: shelter.lat, lng: shelter.lng, status: summary.status, subtitle: shelter.address }]}
              />
            </section>
          ) : null}
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="card p-6">
            <div className="flex items-start justify-between gap-3">
              <span className="rounded-md bg-navy-950 px-2 py-1 text-xs font-semibold tracking-wider text-gold-500">{shelter.code}</span>
              <HoardingStatusBadge status={summary.status} />
            </div>
            <p className="mt-4 text-[11px] font-semibold tracking-wide text-navy-400 uppercase">Bus shelter advertising</p>
            <h1 className="mt-1 font-display text-3xl font-semibold">{shelter.name}</h1>
            <p className="mt-2 flex items-start gap-1.5 text-sm text-navy-500">
              <MapPin className="mt-0.5 size-4 shrink-0 text-gold-600" />
              {shelter.address || shelterLocation(shelter)}
            </p>

            <div className="mt-6 rounded-xl bg-navy-50 p-4">
              <p className="text-xs tracking-wide text-navy-500 uppercase">From</p>
              <p className="mt-1 font-display text-3xl font-semibold">
                {summary.fromPrice != null ? formatINR(summary.fromPrice) : "On request"}
                {summary.fromPrice != null ? <span className="text-base font-normal text-navy-400"> /month</span> : null}
              </p>
              <p className="mt-1 text-xs text-navy-500">
                + {formatNumber(settings.default_gst_percent)}% GST
                {shelter.other_charges ? ` · ${formatINR(shelter.other_charges)} ${shelter.other_charges_note || "other charges"}` : ""}
              </p>
            </div>

            <dl className="mt-6">
              <DetailRow label="District / village">{shelterLocation(shelter)}</DetailRow>
              <DetailRow label="Road / highway">{shelter.road || "—"}</DetailRow>
              <DetailRow label="Advertising faces">{summary.availablePanels} of {summary.panelCount} available</DetailRow>
              <DetailRow label="Lighting">
                {shelter.illumination || "—"}
                {summary.backlit ? " · backlit panels" : ""}
                {shelter.lighting_timings ? <span className="block text-xs text-navy-500">{shelter.lighting_timings}</span> : null}
              </DetailRow>
              {shelter.lat != null && shelter.lng != null ? (
                <DetailRow label="GPS">{shelter.lat.toFixed(5)}, {shelter.lng.toFixed(5)}</DetailRow>
              ) : null}
              {verified ? (
                <DetailRow label="Permission">
                  <span className="inline-flex items-center gap-1 font-medium text-emerald-700"><ShieldCheck className="size-4" /> Verified</span>
                  {shelter.permission_expiry ? <span className="block text-xs text-navy-500">valid until {formatDate(shelter.permission_expiry)}</span> : null}
                </DetailRow>
              ) : permState === "valid" || permState === "expiring" ? (
                <DetailRow label="Permission">Approved</DetailRow>
              ) : permState === "not_required" ? (
                <DetailRow label="Permission">Not required</DetailRow>
              ) : null}
            </dl>

            <div className="mt-6 space-y-2">
              <a href="#panels" className={buttonClass("gold", "lg", "w-full")}>Choose panels</a>
              <ButtonLink href="/enquiry" variant="outline" className="w-full">Go to my enquiry</ButtonLink>
              {settings.whatsapp_number ? (
                <a href={whatsappLink(settings.whatsapp_number, waText)} target="_blank" rel="noopener noreferrer" className={buttonClass("ghost", "md", "w-full")}>
                  <MessageCircle className="size-4" /> Ask on WhatsApp
                </a>
              ) : null}
            </div>
            <p className="mt-4 text-xs text-navy-400">Submitting an enquiry does not confirm a booking. Our team will confirm availability.</p>
          </div>
        </aside>
      </div>

      {nearby.length ? (
        <section className="mt-20">
          <p className="eyebrow">Nearby</p>
          <h2 className="mt-2 font-display text-2xl font-semibold">Other bus shelters in the area</h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {nearby.map((s) => <ShelterCard key={s.id} shelter={s} />)}
          </div>
        </section>
      ) : null}
    </div>
  );
}
