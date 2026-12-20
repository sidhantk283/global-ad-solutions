import Link from "next/link";
import { SlidersHorizontal } from "lucide-react";
import { Button } from "@/components/ui/button";
import type { ShelterFilters as Filters } from "@/lib/data/shelters";
import { DISTRICTS } from "@/lib/types";

export function ShelterFilters({ filters, areas, view }: { filters: Filters; areas: string[]; view: string }) {
  return (
    <form method="get" className="card grid grid-cols-2 gap-3 p-4 sm:gap-4 sm:p-5 lg:grid-cols-6">
      <input type="hidden" name="view" value={view} />
      <div className="col-span-2">
        <label className="label" htmlFor="q">Search</label>
        <input id="q" name="q" defaultValue={filters.q} placeholder="ID, bus stop, road, route…" className="input" />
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
      <div className="flex flex-col justify-end gap-2">
        <label className="flex items-center gap-2 text-sm text-navy-700">
          <input type="checkbox" name="available" value="1" defaultChecked={filters.availableOnly} className="size-4 accent-navy-900" />
          Available faces only
        </label>
        <div className="flex items-center gap-2">
          <Button type="submit" className="flex-1"><SlidersHorizontal className="size-4" /> Apply</Button>
          <Link href={`/bus-shelter-advertising?view=${view}`} className="px-2 py-2 text-sm text-navy-500 hover:text-navy-900">Reset</Link>
        </div>
      </div>
    </form>
  );
}
