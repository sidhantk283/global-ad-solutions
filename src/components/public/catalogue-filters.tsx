import Link from "next/link";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { HoardingFilters } from "@/lib/data/hoardings";
import { HOARDING_STATUS_META } from "@/lib/status";
import { PUBLIC_HOARDING_STATUSES } from "@/lib/types";

export function CatalogueFilters({
  filters,
  districts,
  roads,
  view,
}: {
  filters: HoardingFilters;
  districts: string[];
  roads: string[];
  view: string;
}) {
  return (
    <form method="get" className="card grid grid-cols-2 gap-3 p-4 sm:gap-4 sm:p-5 lg:grid-cols-6">
      <input type="hidden" name="view" value={view} />
      <div className="col-span-2">
        <label className="label" htmlFor="q">Search</label>
        <input id="q" name="q" defaultValue={filters.q} placeholder="ID, name, landmark…" className="input" />
      </div>
      <div>
        <label className="label" htmlFor="district">Location</label>
        <select id="district" name="district" defaultValue={filters.district ?? ""} className="input">
          <option value="">All areas</option>
          {districts.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="road">Road / highway</label>
        <select id="road" name="road" defaultValue={filters.road ?? ""} className="input">
          <option value="">All roads</option>
          {roads.map((r) => <option key={r} value={r}>{r}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="status">Availability</label>
        <select id="status" name="status" defaultValue={filters.status ?? ""} className="input">
          <option value="">Any</option>
          {PUBLIC_HOARDING_STATUSES.map((s) => <option key={s} value={s}>{HOARDING_STATUS_META[s].label}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="sort">Sort by</label>
        <select id="sort" name="sort" defaultValue={filters.sort ?? ""} className="input">
          <option value="">Featured</option>
          <option value="price_asc">Price: low to high</option>
          <option value="price_desc">Price: high to low</option>
          <option value="size_desc">Size: largest first</option>
          <option value="size_asc">Size: smallest first</option>
          <option value="location">Location (A–Z)</option>
        </select>
      </div>
      <div>
        <label className="label" htmlFor="minPrice">Min price / month</label>
        <input id="minPrice" name="minPrice" type="number" min={0} step={1000} defaultValue={filters.minPrice} className="input" placeholder="₹" />
      </div>
      <div>
        <label className="label" htmlFor="maxPrice">Max price / month</label>
        <input id="maxPrice" name="maxPrice" type="number" min={0} step={1000} defaultValue={filters.maxPrice} className="input" placeholder="₹" />
      </div>
      <div>
        <label className="label" htmlFor="budget">Monthly budget</label>
        <input id="budget" name="budget" type="number" min={0} step={1000} defaultValue={filters.budget} className="input" placeholder="₹ per site" />
      </div>
      <div>
        <label className="label" htmlFor="minArea">Min size (sq.ft)</label>
        <input id="minArea" name="minArea" type="number" min={0} defaultValue={filters.minArea} className="input" />
      </div>
      <div>
        <label className="label" htmlFor="maxArea">Max size (sq.ft)</label>
        <input id="maxArea" name="maxArea" type="number" min={0} defaultValue={filters.maxArea} className="input" />
      </div>
      <div className="flex items-end gap-2">
        <Button type="submit" className="flex-1"><SlidersHorizontal className="size-4" /> Apply</Button>
        <Link href={`/hoardings?view=${view}`} className="px-2 py-2 text-sm text-navy-500 hover:text-navy-900">Reset</Link>
      </div>
    </form>
  );
}
