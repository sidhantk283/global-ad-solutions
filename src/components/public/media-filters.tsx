import Link from "next/link";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { MediaFilters } from "@/lib/media";
import { DISTRICTS } from "@/lib/types";

export function MediaFiltersForm({ filters, areas, view }: { filters: MediaFilters; areas: string[]; view: string }) {
  return (
    <form method="get" className="card grid grid-cols-2 gap-3 p-4 sm:gap-4 sm:p-5 lg:grid-cols-8">
      <input type="hidden" name="view" value={view} />
      {filters.category ? <input type="hidden" name="category" value={filters.category} /> : null}
      <div className="col-span-2">
        <label className="label" htmlFor="q">Search</label>
        <input id="q" name="q" defaultValue={filters.q} placeholder="ID, name, road, landmark…" className="input" />
      </div>
      <div>
        <label className="label" htmlFor="district">District</label>
        <select id="district" name="district" defaultValue={filters.district ?? ""} className="input">
          <option value="">All of Goa</option>
          {DISTRICTS.map((d) => <option key={d} value={d}>{d}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="area">Village / area</label>
        <select id="area" name="area" defaultValue={filters.area ?? ""} className="input">
          <option value="">All areas</option>
          {areas.map((a) => <option key={a} value={a}>{a}</option>)}
        </select>
      </div>
      <div>
        <label className="label" htmlFor="maxPrice">Max price / month</label>
        <input id="maxPrice" name="maxPrice" type="number" min={0} step={1000} defaultValue={filters.maxPrice} className="input" placeholder="₹" />
      </div>
      <div>
        <label className="label" htmlFor="minArea">Min size (sq.ft)</label>
        <input id="minArea" name="minArea" type="number" min={0} defaultValue={filters.minArea} className="input" />
      </div>
      <div>
        <label className="label" htmlFor="maxArea">Max size (sq.ft)</label>
        <input id="maxArea" name="maxArea" type="number" min={0} defaultValue={filters.maxArea} className="input" />
      </div>
      <label className="col-span-2 flex items-end gap-2 pb-2.5 text-sm lg:col-span-1">
        <input type="checkbox" name="available" value="1" defaultChecked={filters.availableOnly} className="size-4 accent-navy-900" />
        Available now
      </label>
      <div className="col-span-2 flex items-end justify-end gap-2 lg:col-span-8">
        <Link
          href={`/advertising-media?view=${view}${filters.category ? `&category=${filters.category}` : ""}`}
          className="px-2 py-2 text-sm text-navy-500 hover:text-navy-900"
        >
          Reset
        </Link>
        <Button type="submit"><SlidersHorizontal className="size-4" /> Apply filters</Button>
      </div>
    </form>
  );
}
