import Image from "next/image";
import Link from "next/link";
import { Download, Plus } from "lucide-react";
import { PhotoPlaceholder } from "@/components/public/hoarding-card";
import { HoardingStatusBadge, PermissionBadge } from "@/components/ui/badges";
import { ButtonLink, buttonClass } from "@/components/ui/button";
import { DownloadLink } from "@/components/ui/download-link";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { requireStaff } from "@/lib/auth";
import { listShelters, parseShelterFilters } from "@/lib/data/shelters";
import { formatDate, formatINR, formatSize, todayISO } from "@/lib/format";
import { isPermissionVerified, permissionState } from "@/lib/permissions";
import { shelterCoverPhoto, shelterDisplayFaces, shelterLocation, summariseShelter } from "@/lib/shelters";
import { DISTRICTS } from "@/lib/types";

export const metadata = { title: "Bus shelters" };

export default async function AdminSheltersPage({ searchParams }: PageProps<"/admin/bus-shelters">) {
  const session = await requireStaff();
  const filters = parseShelterFilters(await searchParams);
  const shelters = await listShelters(filters, { includeUnpublished: true });
  const today = todayISO();

  return (
    <>
      <PageHeader
        title={filters.archived ? "Archived bus shelters" : "Bus shelters"}
        description={`${shelters.length} shelter${shelters.length === 1 ? "" : "s"} ${filters.archived ? "archived" : "in inventory"}`}
        actions={
          <>
            <DownloadLink href="/api/admin/export/bus-shelters" variant="outline"><Download className="size-4" /> Export</DownloadLink>
            {session.canEdit ? (
              <ButtonLink href="/admin/bus-shelters/new" variant="gold"><Plus className="size-4" /> Add bus shelter</ButtonLink>
            ) : null}
          </>
        }
      />

      <form className="card mb-6 grid gap-3 p-4 sm:grid-cols-5">
        <input name="q" defaultValue={filters.q} placeholder="Search ID, name, road, route…" className="input sm:col-span-2" />
        <select name="district" defaultValue={filters.district ?? ""} className="input" aria-label="District">
          <option value="">All districts</option>
          {DISTRICTS.map((d) => <option key={d}>{d}</option>)}
        </select>
        <select name="archived" defaultValue={filters.archived ? "1" : ""} className="input" aria-label="Archive">
          <option value="">Current inventory</option>
          <option value="1">Archived</option>
        </select>
        <button className={buttonClass("primary")}>Filter</button>
      </form>

      {shelters.length === 0 ? (
        filters.archived ? (
          <EmptyState title="No archived bus shelters" description="Shelters you archive appear here and can be restored." />
        ) : (
          <EmptyState
            title="No bus shelters yet"
            description="Add a bus shelter with front, side and back display sizes and one package price."
            action={session.canEdit ? <ButtonLink href="/admin/bus-shelters/new" variant="gold">Add bus shelter</ButtonLink> : null}
          />
        )
      ) : (
        <div className="card overflow-x-auto">
          <table className="table-base">
            <thead>
              <tr>
                <th>Shelter</th>
                <th>Location</th>
                <th>Displays</th>
                <th className="text-right">Price</th>
                <th>Status</th>
                <th>Permission</th>
                <th>Web</th>
              </tr>
            </thead>
            <tbody>
              {shelters.map((s) => {
                const photo = shelterCoverPhoto(s);
                const summary = summariseShelter(s);
                const faces = shelterDisplayFaces(s);
                return (
                  <tr key={s.id} className="hover:bg-navy-50/40">
                    <td>
                      <Link href={`/admin/bus-shelters/${s.id}`} className="flex items-center gap-3">
                        <div className="relative size-12 shrink-0 overflow-hidden rounded-lg bg-navy-100">
                          {photo ? <Image src={photo} alt="" fill sizes="48px" className="object-cover" /> : <PhotoPlaceholder label="" />}
                        </div>
                        <div>
                          <p className="text-[11px] font-semibold whitespace-nowrap text-gold-700">{s.code}</p>
                          <p className="font-semibold text-navy-950 hover:underline">{s.name}</p>
                        </div>
                      </Link>
                    </td>
                    <td className="text-navy-600">{shelterLocation(s)}</td>
                    <td className="text-xs text-navy-600">
                      {faces.length
                        ? faces.map((f) => <span key={f.key} className="block whitespace-nowrap">{f.label}: {formatSize(f.width_ft, f.height_ft)}</span>)
                        : "—"}
                    </td>
                    <td className="text-right font-medium whitespace-nowrap">{summary.price != null ? formatINR(summary.price) : "—"}</td>
                    <td><HoardingStatusBadge status={summary.status} /></td>
                    <td>
                      <PermissionBadge state={permissionState(s, today)} verified={isPermissionVerified(s, today)} />
                      {s.permission_status === "approved" && s.permission_expiry ? (
                        <span className="mt-0.5 block text-[11px] text-navy-400">until {formatDate(s.permission_expiry)}</span>
                      ) : null}
                    </td>
                    <td className="text-xs">
                      {s.archived_at ? <span className="text-navy-400">Archived</span> : s.is_published ? <span className="text-emerald-700">Live</span> : <span className="text-navy-400">Hidden</span>}
                    </td>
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
