import type { Metadata } from "next";
import Link from "next/link";
import { BusFront, LayoutGrid, Map as MapIcon, Signpost } from "lucide-react";
import { clsx } from "clsx";
import { HoardingMap, MapLegend, type MapPoint } from "@/components/map/hoarding-map";
import { HoardingCard } from "@/components/public/hoarding-card";
import { MediaFiltersForm } from "@/components/public/media-filters";
import { ClearSelectionButton, SelectAllButton } from "@/components/public/selection-controls";
import { ShelterCard } from "@/components/public/shelter-card";
import { EmptyState } from "@/components/ui/misc";
import { listHoardings } from "@/lib/data/hoardings";
import { getSettings } from "@/lib/data/settings";
import { listSheltersOrEmpty } from "@/lib/data/shelters";
import {
  hoardingListing,
  matchesMediaFilters,
  mediaMapSubtitle,
  parseMediaFilters,
  shelterListing,
  type MediaCategory,
  type MediaListing,
} from "@/lib/media";

export const metadata: Metadata = {
  title: "All Outdoor Advertising Media in Goa – Hoardings & Bus Shelters",
  description:
    "Compare hoardings, billboards and bus shelter advertising across North and South Goa in one place, with live availability, sizes, prices and a combined map.",
  alternates: { canonical: "/advertising-media" },
};

export default async function AdvertisingMediaPage({ searchParams }: PageProps<"/advertising-media">) {
  const sp = await searchParams;
  const filters = parseMediaFilters(sp);
  const view = sp.view === "map" ? "map" : "grid";
  const [settings, hoardings, shelters] = await Promise.all([
    getSettings(),
    listHoardings(),
    listSheltersOrEmpty("advertising-media"),
  ]);

  const all: MediaListing[] = [...hoardings.map((h) => hoardingListing(h, settings)), ...shelters.map(shelterListing)];
  const areas = [...new Set(all.map((l) => l.area).filter(Boolean))].sort();
  const inAnyCategory = all.filter((l) => matchesMediaFilters(l, { ...filters, category: undefined }));
  const counts = {
    all: inAnyCategory.length,
    hoarding: inAnyCategory.filter((l) => l.category === "hoarding").length,
    shelter: inAnyCategory.filter((l) => l.category === "shelter").length,
  };
  const shown = inAnyCategory.filter((l) => !filters.category || l.category === filters.category);
  const shownIds = new Set(shown.map((l) => l.id));
  const shownHoardings = hoardings.filter((h) => shownIds.has(h.id));
  const shownShelters = shelters.filter((s) => shownIds.has(s.id));
  const selectable = (category: MediaCategory) => shown.filter((l) => l.category === category).flatMap((l) => l.selectable);

  const params = new URLSearchParams(
    Object.entries(sp).flatMap(([k, v]) => (typeof v === "string" && k !== "view" && k !== "category" ? [[k, v]] : [])),
  );
  const href = (next: { view?: string; category?: MediaCategory | null }) => {
    const q = new URLSearchParams(params);
    q.set("view", next.view ?? view);
    const category = next.category === undefined ? filters.category : next.category;
    if (category) q.set("category", category);
    return `/advertising-media?${q.toString()}`;
  };

  const points: MapPoint[] = shown
    .filter((l) => l.lat != null && l.lng != null)
    .map((l) => ({
      id: l.id,
      code: l.code,
      name: l.name,
      lat: l.lat!,
      lng: l.lng!,
      status: l.status,
      subtitle: mediaMapSubtitle(l),
      href: l.href,
      label: l.category === "shelter" ? "BS" : undefined,
    }));

  const tabs: { key: MediaCategory | null; label: string; count: number; icon?: typeof Signpost }[] = [
    { key: null, label: "All media", count: counts.all },
    { key: "hoarding", label: "Hoardings & billboards", count: counts.hoarding, icon: Signpost },
    { key: "shelter", label: "Bus shelters", count: counts.shelter, icon: BusFront },
  ];

  return (
    <div className="container-page py-12">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">All advertising media</p>
          <h1 className="mt-2 font-display text-4xl font-semibold">Hoardings and bus shelters across Goa</h1>
          <p className="mt-2 max-w-2xl text-navy-500">
            Compare every advertising space in one place. Mix hoardings and bus shelter panels in a single enquiry; we show the
            costs for each category separately.
          </p>
        </div>
        <div className="inline-flex self-start rounded-lg border border-navy-200 bg-white p-1 sm:self-auto">
          {[
            { v: "grid", label: "Grid", icon: LayoutGrid },
            { v: "map", label: "Map", icon: MapIcon },
          ].map(({ v, label, icon: Icon }) => (
            <Link
              key={v}
              href={href({ view: v })}
              className={clsx(
                "inline-flex items-center gap-1.5 rounded-md px-3 py-1.5 text-sm font-medium",
                view === v ? "bg-navy-900 text-white" : "text-navy-600 hover:text-navy-900",
              )}
            >
              <Icon className="size-4" /> {label}
            </Link>
          ))}
        </div>
      </div>

      <div className="mt-8 flex flex-wrap items-center justify-between gap-3">
        <nav aria-label="Advertising category" className="flex flex-wrap gap-1 rounded-xl border border-navy-100 bg-white p-1">
          {tabs.map(({ key, label, count, icon: Icon }) => (
            <Link
              key={label}
              href={href({ category: key })}
              aria-current={filters.category === (key ?? undefined) ? "page" : undefined}
              className={clsx(
                "inline-flex items-center gap-1.5 rounded-lg px-3 py-1.5 text-sm font-medium",
                filters.category === (key ?? undefined) ? "bg-navy-900 text-white" : "text-navy-600 hover:bg-navy-50",
              )}
            >
              {Icon ? <Icon className="size-4" /> : null} {label} <span className="text-xs opacity-70">({count})</span>
            </Link>
          ))}
        </nav>
        <ClearSelectionButton />
      </div>

      <div className="mt-4">
        <MediaFiltersForm filters={filters} areas={areas} view={view} />
      </div>

      <div className="mt-10">
        {shown.length === 0 ? (
          <EmptyState title="No advertising spaces match these filters" description="Try another area, a higher price limit or a wider size range." />
        ) : view === "map" ? (
          <div className="space-y-4">
            <div className="flex flex-wrap items-center gap-x-6 gap-y-2">
              <MapLegend />
              <span className="text-xs text-navy-600"><b>BS</b> on a pin = bus shelter</span>
            </div>
            <HoardingMap points={points} height={620} />
            {points.length < shown.length ? (
              <p className="text-xs text-navy-400">{shown.length - points.length} space(s) without map coordinates are listed in grid view.</p>
            ) : null}
          </div>
        ) : (
          <div className="space-y-14">
            {shownHoardings.length ? (
              <section>
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <h2 className="flex items-center gap-2 font-display text-2xl font-semibold">
                    <Signpost className="size-5 text-gold-600" /> Hoardings &amp; billboards
                    <span className="text-base font-normal text-navy-400">({shownHoardings.length})</span>
                  </h2>
                  <SelectAllButton items={selectable("hoarding")} label={`Select all ${selectable("hoarding").length} available hoardings shown`} />
                </div>
                <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {shownHoardings.map((h) => <HoardingCard key={h.id} hoarding={h} settings={settings} />)}
                </div>
              </section>
            ) : null}
            {shownShelters.length ? (
              <section>
                <div className="flex flex-wrap items-end justify-between gap-3">
                  <h2 className="flex items-center gap-2 font-display text-2xl font-semibold">
                    <BusFront className="size-5 text-gold-600" /> Bus shelters
                    <span className="text-base font-normal text-navy-400">({shownShelters.length})</span>
                  </h2>
                  <SelectAllButton items={selectable("shelter")} label={`Select all ${selectable("shelter").length} available panels shown`} />
                </div>
                <div className="mt-6 grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
                  {shownShelters.map((s) => <ShelterCard key={s.id} shelter={s} />)}
                </div>
              </section>
            ) : null}
          </div>
        )}
      </div>
    </div>
  );
}
