import type { Metadata } from "next";
import Link from "next/link";
import { LayoutGrid, Map as MapIcon } from "lucide-react";
import { clsx } from "clsx";
import { HoardingMap, MapLegend, type MapPoint } from "@/components/map/hoarding-map";
import { ShelterCard } from "@/components/public/shelter-card";
import { ShelterFilters } from "@/components/public/shelter-filters";
import { EmptyState } from "@/components/ui/misc";
import { getShelterFilterOptions, listShelters, parseShelterFilters } from "@/lib/data/shelters";
import { formatINR } from "@/lib/format";
import { matchesShelterFilters, shelterLocation, summariseShelter } from "@/lib/shelters";

export const metadata: Metadata = {
  title: "Bus Shelter & Bus Stop Advertising in Goa",
  description:
    "Advertise on bus shelters across Goa: front, rear and side panels, backlit faces and full shelter branding, with live availability and map locations.",
  alternates: { canonical: "/bus-shelter-advertising" },
};

export default async function BusSheltersPage({ searchParams }: PageProps<"/bus-shelter-advertising">) {
  const sp = await searchParams;
  const filters = parseShelterFilters(sp);
  const view = sp.view === "map" ? "map" : "grid";
  const [all, options] = await Promise.all([listShelters(filters), getShelterFilterOptions()]);
  const shelters = all
    .map((s) => ({ s, summary: summariseShelter(s) }))
    .filter(({ summary }) => matchesShelterFilters(summary, filters));

  const params = new URLSearchParams(
    Object.entries(sp).flatMap(([k, v]) => (typeof v === "string" && k !== "view" ? [[k, v]] : [])),
  );
  const viewHref = (v: string) => `/bus-shelter-advertising?${new URLSearchParams([...params, ["view", v]]).toString()}`;

  const points: MapPoint[] = shelters
    .filter(({ s }) => s.lat != null && s.lng != null)
    .map(({ s, summary }) => ({
      id: s.id,
      code: s.code,
      name: s.name,
      lat: s.lat!,
      lng: s.lng!,
      status: summary.status,
      subtitle: `${shelterLocation(s)} · ${summary.availablePanels}/${summary.panelCount} faces free${summary.fromPrice != null ? ` · from ${formatINR(summary.fromPrice)}/mo` : ""}`,
      href: `/bus-shelter-advertising/${s.code}`,
    }));

  return (
    <div className="container-page py-12">
      <div className="flex flex-col justify-between gap-4 sm:flex-row sm:items-end">
        <div>
          <p className="eyebrow">Bus shelter & bus stop advertising</p>
          <h1 className="mt-2 font-display text-4xl font-semibold">Bus shelters across Goa</h1>
          <p className="mt-2 max-w-2xl text-navy-500">
            Book a single front, rear or side panel, a backlit face, or brand the whole shelter.{" "}
            {shelters.length} shelter{shelters.length === 1 ? "" : "s"} match your filters.
          </p>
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
        <ShelterFilters filters={filters} areas={options.areas} view={view} />
      </div>

      <div className="mt-10">
        {shelters.length === 0 ? (
          <EmptyState
            title={all.length === 0 && !params.size ? "Bus shelter listings are coming soon" : "No bus shelters match these filters"}
            description={
              all.length === 0 && !params.size
                ? "Contact us on WhatsApp for current bus shelter availability."
                : "Try another area, a higher price limit, or include faces that are currently booked."
            }
          />
        ) : view === "map" ? (
          <div className="space-y-4">
            <MapLegend />
            <HoardingMap points={points} height={620} />
            {points.length < shelters.length ? (
              <p className="text-xs text-navy-400">{shelters.length - points.length} shelter(s) without map coordinates are listed in grid view.</p>
            ) : null}
          </div>
        ) : (
          <div className="grid gap-6 sm:grid-cols-2 lg:grid-cols-3">
            {shelters.map(({ s }) => <ShelterCard key={s.id} shelter={s} />)}
          </div>
        )}
      </div>
    </div>
  );
}
