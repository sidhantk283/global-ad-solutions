import type { Metadata } from "next";
import Link from "next/link";
import { notFound, permanentRedirect } from "next/navigation";
import { ArrowLeft, ExternalLink, MapPin, MessageCircle, ShieldCheck } from "lucide-react";
import { AddToEnquiryButton } from "@/components/public/cart-button";
import { HoardingCard } from "@/components/public/hoarding-card";
import { PhotoGallery } from "@/components/public/photo-gallery";
import { RequestHoardingButton } from "@/components/public/request-hoarding-button";
import { HoardingMap } from "@/components/map/hoarding-map";
import { HoardingStatusBadge } from "@/components/ui/badges";
import { buttonClass } from "@/components/ui/button";
import { DetailRow } from "@/components/ui/misc";
import { distanceKm, getBookedWindows, getHoardingByCode, listHoardings } from "@/lib/data/hoardings";
import { getSettings } from "@/lib/data/settings";
import { formatDate, formatDateRange, formatINR, formatNumber, formatSize, todayISO } from "@/lib/format";
import { googleMapsUrl, locationLabel, primaryPhoto, toCartItem } from "@/lib/hoarding-view";
import { isPermissionVerified, permissionState } from "@/lib/permissions";
import { effectiveMonthlyRate, gstPercent, hasDiscount } from "@/lib/pricing";
import { buildEnquiryMessage, whatsappLink } from "@/lib/whatsapp";

export async function generateMetadata({ params }: PageProps<"/hoardings/[code]">): Promise<Metadata> {
  const { code } = await params;
  const h = await getHoardingByCode(code);
  if (!h) return { title: "Hoarding not found" };
  const photo = primaryPhoto(h);
  return {
    title: `${h.name} (${h.code}) – ${locationLabel(h)}`,
    description: `${formatSize(h.width_ft, h.height_ft)} billboard at ${h.address || locationLabel(h)}, Goa. ${h.description}`.slice(0, 160),
    alternates: { canonical: `/hoardings/${h.code}` },
    openGraph: photo ? { images: [{ url: photo }] } : undefined,
  };
}

export default async function HoardingDetailPage({ params }: PageProps<"/hoardings/[code]">) {
  const { code } = await params;
  const hoarding = await getHoardingByCode(code);
  if (!hoarding || !hoarding.is_published || hoarding.archived_at || hoarding.status === "inactive") notFound();
  if (hoarding.code !== code) permanentRedirect(`/hoardings/${hoarding.code}`);
  const today = todayISO();
  const permState = permissionState(hoarding, today);
  const verified = isPermissionVerified(hoarding, today);

  const [settings, windows, all] = await Promise.all([getSettings(), getBookedWindows(hoarding.id), listHoardings()]);
  const rate = effectiveMonthlyRate(hoarding, settings);
  const gst = gstPercent(hoarding, settings);
  const mapsUrl = googleMapsUrl(hoarding);
  const cartItem = toCartItem(hoarding, settings);

  const nearby =
    hoarding.lat != null && hoarding.lng != null
      ? all
          .filter((h) => h.id !== hoarding.id && h.lat != null && h.lng != null)
          .map((h) => ({ h, d: distanceKm({ lat: hoarding.lat!, lng: hoarding.lng! }, { lat: h.lat!, lng: h.lng! }) }))
          .sort((a, b) => a.d - b.d)
          .slice(0, 3)
          .map((x) => x.h)
      : all.filter((h) => h.id !== hoarding.id && h.district === hoarding.district).slice(0, 3);

  const waText = buildEnquiryMessage({ sites: [cartItem] });

  return (
    <div className="container-page py-10">
      <Link href="/hoardings" className="inline-flex items-center gap-1 text-sm text-navy-500 hover:text-navy-900">
        <ArrowLeft className="size-4" /> All hoardings
      </Link>

      <div className="mt-6 grid gap-10 lg:grid-cols-[1.5fr_1fr]">
        <div className="space-y-10">
          <PhotoGallery photos={hoarding.hoarding_photos} alt={hoarding.name} />

          <section>
            <h2 className="font-display text-2xl font-semibold">About this site</h2>
            <p className="mt-3 leading-relaxed whitespace-pre-line text-navy-700">{hoarding.description || "Details coming soon."}</p>
            <div className="mt-6 grid gap-6 sm:grid-cols-2">
              <div className="card p-5">
                <p className="eyebrow">Nearby landmarks</p>
                <p className="mt-2 text-sm whitespace-pre-line text-navy-700">{hoarding.landmarks || "—"}</p>
              </div>
              <div className="card p-5">
                <p className="eyebrow">Road visibility</p>
                <p className="mt-2 text-sm whitespace-pre-line text-navy-700">{hoarding.visibility_notes || "—"}</p>
              </div>
            </div>
            {hoarding.additional_notes ? (
              <div className="card mt-6 p-5">
                <p className="eyebrow">Additional notes</p>
                <p className="mt-2 text-sm whitespace-pre-line text-navy-700">{hoarding.additional_notes}</p>
              </div>
            ) : null}
          </section>

          {hoarding.lat != null && hoarding.lng != null ? (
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
                points={[{ id: hoarding.id, code: hoarding.code, name: hoarding.name, lat: hoarding.lat, lng: hoarding.lng, status: hoarding.status, subtitle: hoarding.address }]}
              />
            </section>
          ) : null}
        </div>

        <aside className="lg:sticky lg:top-24 lg:self-start">
          <div className="card p-6">
            <div className="flex items-start justify-between gap-3">
              <span className="rounded-md bg-navy-950 px-2 py-1 text-xs font-semibold tracking-wider text-gold-500">{hoarding.code}</span>
              <HoardingStatusBadge status={hoarding.status} />
            </div>
            <h1 className="mt-4 font-display text-3xl font-semibold">{hoarding.name}</h1>
            <p className="mt-2 flex items-start gap-1.5 text-sm text-navy-500">
              <MapPin className="mt-0.5 size-4 shrink-0 text-gold-600" />
              {hoarding.address || locationLabel(hoarding)}
            </p>

            <div className="mt-6 rounded-xl bg-navy-50 p-4">
              <p className="text-xs tracking-wide text-navy-500 uppercase">Monthly rental</p>
              <p className="mt-1 font-display text-3xl font-semibold">
                {formatINR(rate)}
                {hasDiscount(hoarding, settings) ? (
                  <span className="ml-2 text-sm font-normal text-navy-400 line-through">{formatINR(hoarding.monthly_price)}</span>
                ) : null}
              </p>
              <p className="mt-1 text-xs text-navy-500">
                + {formatNumber(gst)}% GST ·{" "}
                {hoarding.other_charges
                  ? `${formatINR(hoarding.other_charges)} one-time ${hoarding.other_charges_note || "other charges"}`
                  : "printing & mounting extra"}
              </p>
            </div>

            <dl className="mt-6">
              <DetailRow label="District / area">{locationLabel(hoarding)}</DetailRow>
              <DetailRow label="Road / highway">{hoarding.road || "—"}</DetailRow>
              <DetailRow label="Dimensions (W × H)">{formatSize(hoarding.width_ft, hoarding.height_ft)}</DetailRow>
              <DetailRow label="Advertising area">{formatNumber(hoarding.area_sqft)} sq.ft</DetailRow>
              <DetailRow label="Lighting">
                {hoarding.illumination || "—"}
                {hoarding.lighting_timings ? <span className="block text-xs text-navy-500">{hoarding.lighting_timings}</span> : null}
              </DetailRow>
              {hoarding.facing ? <DetailRow label="Traffic direction">{hoarding.facing}</DetailRow> : null}
              {hoarding.lat != null && hoarding.lng != null ? (
                <DetailRow label="GPS">{hoarding.lat.toFixed(5)}, {hoarding.lng.toFixed(5)}</DetailRow>
              ) : null}
              {verified ? (
                <DetailRow label="Permission">
                  <span className="inline-flex items-center gap-1 font-medium text-emerald-700">
                    <ShieldCheck className="size-4" /> Verified
                  </span>
                  {hoarding.permission_expiry ? <span className="block text-xs text-navy-500">valid until {formatDate(hoarding.permission_expiry)}</span> : null}
                </DetailRow>
              ) : permState === "valid" || permState === "expiring" ? (
                <DetailRow label="Permission">Approved</DetailRow>
              ) : permState === "not_required" ? (
                <DetailRow label="Permission">Not required</DetailRow>
              ) : null}
            </dl>

            {windows.length ? (
              <div className="mt-6">
                <p className="label">Booked dates</p>
                <ul className="space-y-1 text-sm text-navy-700">
                  {windows.map((w) => (
                    <li key={`${w.start_date}-${w.end_date}`} className="rounded-md bg-rose-50 px-3 py-1.5 text-rose-800">
                      {formatDateRange(w.start_date, w.end_date)}
                    </li>
                  ))}
                </ul>
                <p className="mt-2 text-xs text-navy-400">Dates outside these windows can be requested.</p>
              </div>
            ) : null}

            <div className="mt-6 space-y-2">
              <RequestHoardingButton item={cartItem} />
              <AddToEnquiryButton item={cartItem} block />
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
          <h2 className="mt-2 font-display text-2xl font-semibold">Other sites in the area</h2>
          <div className="mt-8 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {nearby.map((h) => (
              <HoardingCard key={h.id} hoarding={h} settings={settings} />
            ))}
          </div>
        </section>
      ) : null}
    </div>
  );
}
