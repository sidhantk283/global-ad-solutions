import Image from "next/image";
import Link from "next/link";
import { Download, Plus, RefreshCw } from "lucide-react";
import { ActionButton } from "@/components/admin/action-button";
import { StatusSelect } from "@/components/admin/status-select";
import { PhotoPlaceholder } from "@/components/public/hoarding-card";
import { ButtonLink, buttonClass } from "@/components/ui/button";
import { DownloadLink } from "@/components/ui/download-link";
import { PermissionBadge } from "@/components/ui/badges";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { requireStaff } from "@/lib/auth";
import { listHoardings, parseHoardingFilters } from "@/lib/data/hoardings";
import { formatDate, formatINR, formatNumber, formatSize, todayISO } from "@/lib/format";
import { locationLabel, primaryPhoto } from "@/lib/hoarding-view";
import { isPermissionVerified, permissionState } from "@/lib/permissions";
import { HOARDING_STATUS_META } from "@/lib/status";
import { DISTRICTS, HOARDING_STATUSES } from "@/lib/types";
import { refreshStatuses } from "./actions";

export const metadata = { title: "Hoardings" };

export default async function AdminHoardingsPage({ searchParams }: PageProps<"/admin/hoardings">) {
  const session = await requireStaff();
  const filters = parseHoardingFilters(await searchParams);
  const hoardings = await listHoardings(filters, { includeUnpublished: true });
  const today = todayISO();

  return (
    <>
      <PageHeader
        title={filters.archived ? "Archived hoardings" : "Hoardings"}
        description={`${hoardings.length} site${hoardings.length === 1 ? "" : "s"} ${filters.archived ? "archived" : "in inventory"}`}
        actions={
          <>
            <DownloadLink href="/api/admin/export/hoardings" variant="outline"><Download className="size-4" /> Export</DownloadLink>
            {session.canEdit ? (
              <>
                <ActionButton action={refreshStatuses}><RefreshCw className="size-4" /> Sync availability</ActionButton>
                <ButtonLink href="/admin/hoardings/new" variant="gold"><Plus className="size-4" /> Add hoarding</ButtonLink>
              </>
            ) : null}
          </>
        }
      />

      <form className="card mb-6 grid gap-3 p-4 sm:grid-cols-6">
        <input name="q" defaultValue={filters.q} placeholder="Search ID, name, road…" className="input sm:col-span-2" />
        <select name="district" defaultValue={filters.district ?? ""} className="input" aria-label="District">
          <option value="">All districts</option>
          {DISTRICTS.map((d) => <option key={d}>{d}</option>)}
        </select>
        <select name="status" defaultValue={filters.status ?? ""} className="input" aria-label="Status">
          <option value="">All statuses</option>
          {HOARDING_STATUSES.map((s) => <option key={s} value={s}>{HOARDING_STATUS_META[s].label}</option>)}
        </select>
        <select name="archived" defaultValue={filters.archived ? "1" : ""} className="input" aria-label="Archive">
          <option value="">Current inventory</option>
          <option value="1">Archived</option>
        </select>
        <button className={buttonClass("primary")}>Filter</button>
      </form>

      {hoardings.length === 0 ? (
        filters.archived ? (
          <EmptyState title="No archived hoardings" description="Hoardings you archive appear here and can be restored." />
        ) : (
          <EmptyState
            title="No hoardings found"
            description="Add a billboard with photos, dimensions, pricing and map location, or clear the filters."
            action={session.canEdit ? <ButtonLink href="/admin/hoardings/new" variant="gold">Add hoarding</ButtonLink> : null}
          />
        )
      ) : (
        <div className="card overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Hoarding</th>
                <th>Location</th>
                <th>Size</th>
                <th className="text-right">Monthly</th>
                <th>Status</th>
                <th>Permission</th>
                <th>Web</th>
              </tr>
            </thead>
            <tbody>
              {hoardings.map((h) => {
                const photo = primaryPhoto(h);
                return (
                  <tr key={h.id} className="hover:bg-navy-50/40">
                    <td>
                      <Link href={`/admin/hoardings/${h.id}`} className="flex items-center gap-3">
                        <div className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-navy-100">
                          {photo ? <Image src={photo} alt="" fill sizes="48px" className="object-cover" /> : <PhotoPlaceholder label="" />}
                        </div>
                        <div>
                          <p className="text-[11px] font-semibold whitespace-nowrap text-gold-700">{h.code}</p>
                          <p className="font-semibold text-navy-950 hover:underline">{h.name}</p>
                        </div>
                      </Link>
                    </td>
                    <td className="text-navy-600">{locationLabel(h)}<br /><span className="text-xs text-navy-400">{h.road}</span></td>
                    <td className="whitespace-nowrap text-navy-600">{formatSize(h.width_ft, h.height_ft)}<br /><span className="text-xs text-navy-400">{formatNumber(h.area_sqft)} sq.ft</span></td>
                    <td className="text-right font-medium whitespace-nowrap">{formatINR(h.monthly_price)}</td>
                    <td><StatusSelect id={h.id} status={h.status} disabled={!session.canEdit} /></td>
                    <td>
                      <PermissionBadge state={permissionState(h, today)} verified={isPermissionVerified(h, today)} />
                      {h.permission_status === "approved" && h.permission_expiry ? (
                        <span className="mt-0.5 block text-[11px] text-navy-400">until {formatDate(h.permission_expiry)}</span>
                      ) : null}
                    </td>
                    <td className="text-xs">{h.archived_at ? <span className="text-navy-400">Archived</span> : h.is_published ? <span className="text-emerald-700">Live</span> : <span className="text-navy-400">Hidden</span>}{h.is_featured ? <span className="ml-1 text-gold-700" title="Featured on homepage" aria-label="Featured">★</span> : null}</td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
