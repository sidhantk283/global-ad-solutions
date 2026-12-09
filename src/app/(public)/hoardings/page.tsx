import type { Metadata } from "next";
import Link from "next/link";
import { LayoutGrid, Map as MapIcon } from "lucide-react";
import { clsx } from "clsx";
import { CatalogueFilters } from "@/components/public/catalogue-filters";
import { HoardingCard } from "@/components/public/hoarding-card";
import { HoardingMap, MapLegend, type MapPoint } from "@/components/map/hoarding-map";
import { EmptyState } from "@/components/ui/misc";
import { getFilterOptions, listHoardings, parseHoardingFilters } from "@/lib/data/hoardings";
import { matchSummary } from "@/lib/format";
import { getSettings } from "@/lib/data/settings";
import { formatINR } from "@/lib/format";
import { locationLabel } from "@/lib/hoarding-view";
import { effectiveMonthlyRate } from "@/lib/pricing";

export const metadata: Metadata = {
  title: "Billboard & Hoarding Inventory in Goa",
  description: "Browse billboard and hoarding sites across Goa with live availability, sizes, monthly prices and map locations.",
  alternates: { canonical: "/hoardings" },
};

export default async function HoardingsPage({ searchParams }: PageProps<"/hoardings">) {
  const sp = await searchParams;
  const filters = parseHoardingFilters(sp);
  const view = sp.view === "map" ? "map" : "grid";
  const [settings, hoardings, options] = await Promise.all([getSettings(), listHoardings(filters), getFilterOptions()]);

  const params = new URLSearchParams(
    Object.entries(sp).flatMap(([k, v]) => (typeof v === "string" && k !== "view" ? [[k, v]] : [])),
  );
  const viewHref = (v: string) => `/hoardings?${new URLSearchParams([...params, ["view", v]]).toString()}`;

  const points: MapPoint[] = hoardings
    .filter((h) => h.lat != null && h.lng != null)
    .map((h) => ({
      id: h.id,
      code: h.code,
      name: h.name,
      lat: h.lat!,
      lng: h.lng!,
      status: h.status,
      subtitle: `${locationLabel(h)} · ${formatINR(effectiveMonthlyRate(h, settings))}/mo`,
      href: `/hoardings/${h.code}`,
    }));

  return (
    <div className="container-page py-12">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Inventory</p>
          <h1 className="mt-2 font-display text-4xl font-semibold">Hoardings across Goa</h1>
          <p className="mt-2 text-navy-500">{matchSummary(hoardings.length)}</p>
        </div>
        <div className="inline-flex self-start rounded-lg border border-navy-200 bg-white p-1 sm:self-auto">
          {[
            { v: "grid", label: "Grid", icon: LayoutGrid },
            { v: "map", label: "Map", icon: MapIcon },
          ].map(({ v, label, icon: Icon }) => (
            <Link
              key={v}
              href={viewHref(v)}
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

      <div className="mt-8">
        <CatalogueFilters filters={filters} districts={options.districts} roads={options.roads} view={view} />
      </div>

      <div className="mt-10">
        {hoardings.length === 0 ? (
          <EmptyState title="No hoardings match these filters" description="Try widening your price range or clearing the location filter." />
        ) : view === "map" ? (
          <div className="space-y-4">
            <MapLegend />
            <HoardingMap points={points} height={620} />
            {points.length < hoardings.length ? (
              <p className="text-xs text-navy-400">{hoardings.length - points.length} site(s) without map coordinates are listed in grid view.</p>
            ) : null}
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {hoardings.map((h) => (
              <HoardingCard key={h.id} hoarding={h} settings={settings} />
            ))}
          </div>
        )}
      </div>
    </div>
  );
}
