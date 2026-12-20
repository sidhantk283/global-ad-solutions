import Link from "next/link";
import { ArrowRight, Download, FilePlus2, Plus, ShieldAlert } from "lucide-react";
import { EnquiryStatusBadge } from "@/components/ui/badges";
import { ButtonLink } from "@/components/ui/button";
import { DownloadLink } from "@/components/ui/download-link";
import { PageHeader, StatCard } from "@/components/ui/misc";
import { requireStaff } from "@/lib/auth";
import { currentAndUpcoming } from "@/lib/bookings";
import { formatDate, formatDateRange, formatINR, todayISO } from "@/lib/format";
import { PERMISSION_WARNING_DAYS, permissionState } from "@/lib/permissions";
import { campaignMonths } from "@/lib/pricing";
import { HOARDING_STATUS_META } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import { effectivePanelStatus } from "@/lib/shelters";
import { HOARDING_STATUSES, type Enquiry, type Hoarding, type HoardingStatus, type ShelterStatus } from "@/lib/types";

export const metadata = { title: "Dashboard" };

type PermissionRow = Pick<Hoarding, "permission_status" | "permission_number" | "permission_expiry" | "permission_verified_at">;

// Fixed labels: ICU abbreviates September as "Sept", which wraps under the narrow bars.
const MONTHS = ["Jan", "Feb", "Mar", "Apr", "May", "Jun", "Jul", "Aug", "Sep", "Oct", "Nov", "Dec"];

function monthKey(iso: string) {
  return iso.slice(0, 7);
}

export default async function DashboardPage() {
  const session = await requireStaff();
  const supabase = await createClient();
  if (session.canEdit) await supabase.rpc("refresh_hoarding_statuses");

  const today = todayISO();
  const [{ data: hoardings }, { count: enquiryCount }, { count: newEnquiries }, { count: bookingCount }, { data: recent }, { data: bookingItems }, { count: proposalCount }, { data: shelters }] =
    await Promise.all([
      supabase
        .from("hoardings")
        .select("id, code, name, status, permission_status, permission_number, permission_expiry, permission_verified_at")
        .is("archived_at", null),
      supabase.from("enquiries").select("id", { count: "exact", head: true }),
      supabase.from("enquiries").select("id", { count: "exact", head: true }).eq("status", "new"),
      supabase.from("bookings").select("id", { count: "exact", head: true }).eq("status", "confirmed"),
      supabase.from("enquiries").select("*").order("created_at", { ascending: false }).limit(6),
      supabase
        .from("booking_hoardings")
        .select("start_date, end_date, monthly_rate, hoardings(code, name), bookings(id, code, status, clients(company))")
        .eq("is_active", true),
      supabase.from("pitch_proposals").select("id", { count: "exact", head: true }).in("status", ["draft", "sent"]),
      supabase
        .from("bus_shelters")
        .select("id, code, name, status, permission_status, permission_number, permission_expiry, permission_verified_at, shelter_panels(status, archived_at)")
        .is("archived_at", null),
    ]);

  const statusCounts = Object.fromEntries(HOARDING_STATUSES.map((s) => [s, 0])) as Record<HoardingStatus, number>;
  for (const h of hoardings ?? []) statusCounts[h.status as HoardingStatus]++;
  const total = hoardings?.length ?? 0;
  const permissionSites = [
    ...(hoardings ?? []).map((h) => ({ ...h, href: `/admin/hoardings/${h.id}` })),
    ...(shelters ?? []).map((s) => ({ ...s, href: `/admin/bus-shelters/${s.id}` })),
  ];
  const renewals = permissionSites
    .map((h) => ({ ...h, state: permissionState(h as PermissionRow, today) }))
    .filter((h) => h.state === "expired" || h.state === "expiring")
    .sort((a, b) => String(a.permission_expiry).localeCompare(String(b.permission_expiry)));
  const unrecorded = permissionSites.filter((h) => permissionState(h as PermissionRow, today) === "missing").length;

  const liveShelters = (shelters ?? []).filter((s) => s.status !== "inactive");
  const shelterPanels = liveShelters.flatMap((s) =>
    ((s.shelter_panels ?? []) as { status: HoardingStatus; archived_at: string | null }[])
      .filter((p) => !p.archived_at && p.status !== "inactive")
      .map((p) => ({ status: effectivePanelStatus(s as { status: ShelterStatus }, p) })),
  );
  const freePanels = shelterPanels.filter((p) => p.status === "available").length;

  type Item = { start_date: string; end_date: string; monthly_rate: number; hoardings: { code: string; name: string } | null; bookings: { id: string; code: string; status: string; clients: { company: string } | null } | null };
  const items = (bookingItems ?? []) as unknown as Item[];

  // Monthly summary: 6 months back → 5 months ahead, by campaign start month.
  const months: { key: string; month: string; year: string; count: number; value: number }[] = [];
  const base = new Date(`${today.slice(0, 7)}-01T00:00:00Z`);
  for (let i = -6; i <= 5; i++) {
    const d = new Date(base);
    d.setUTCMonth(d.getUTCMonth() + i);
    const key = d.toISOString().slice(0, 7);
    months.push({ key, month: MONTHS[d.getUTCMonth()], year: `’${key.slice(2, 4)}`, count: 0, value: 0 });
  }
  for (const it of items) {
    const m = months.find((x) => x.key === monthKey(it.start_date));
    if (m) {
      m.count++;
      m.value += Number(it.monthly_rate) * campaignMonths(it.start_date, it.end_date);
    }
  }
  const maxValue = Math.max(1, ...months.map((m) => m.value));
  const upcoming = currentAndUpcoming(items, today);
  const occupancy = total ? Math.round((statusCounts.booked / total) * 100) : 0;

  return (
    <>
      <PageHeader
        title={`Welcome${session.profile.full_name ? `, ${session.profile.full_name.split(" ")[0]}` : ""}`}
        description="Inventory, pipeline and bookings at a glance."
        actions={
          session.canEdit ? (
            <>
              <ButtonLink href="/admin/hoardings/new" variant="outline"><Plus className="size-4" /> Hoarding</ButtonLink>
              <ButtonLink href="/admin/proposals/new" variant="gold"><FilePlus2 className="size-4" /> Pitch pack</ButtonLink>
            </>
          ) : null
        }
      />

      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <StatCard label="Total hoardings" value={total} hint={`${occupancy}% currently booked`} />
        <StatCard
          label="Available"
          value={statusCounts.available}
          hint={`${statusCounts.reserved} reserved · ${statusCounts.under_maintenance + statusCounts.inactive} maintenance / inactive`}
          accent
        />
        <StatCard label="Booked now" value={statusCounts.booked} hint={`${bookingCount ?? 0} confirmed booking${bookingCount === 1 ? "" : "s"}`} />
        <StatCard label="Enquiries" value={enquiryCount ?? 0} hint={`${newEnquiries ?? 0} new · ${proposalCount ?? 0} open pitches`} />
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <section className="card p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Monthly booking summary</h2>
            <DownloadLink href="/api/admin/export/bookings" variant="ghost" size="sm"><Download className="size-3.5" /> Export</DownloadLink>
          </div>
          <p className="text-xs text-navy-500">Booked rental value by campaign start month (excl. GST)</p>
          <div className="mt-6 flex h-52 items-end gap-2">
            {months.map((m) => (
              <div key={m.key} className="flex min-w-0 flex-1 flex-col items-center gap-1" title={`${m.month} ${m.key.slice(0, 4)}: ${m.count} booking lines · ${formatINR(m.value)}`}>
                <span className="text-[10px] text-navy-500">{m.count || ""}</span>
                <div
                  className={`w-full rounded-t ${m.key === today.slice(0, 7) ? "bg-gold-500" : "bg-navy-800"}`}
                  style={{ height: `${Math.max(2, (m.value / maxValue) * 170)}px`, opacity: m.value ? 1 : 0.15 }}
                />
                <span className="text-center text-[10px] leading-tight whitespace-nowrap text-navy-400">{m.month}<br />{m.year}</span>
              </div>
            ))}
          </div>
        </section>

        <section className="card p-6">
          <h2 className="font-display text-lg font-semibold">Inventory status</h2>
          <ul className="mt-4 space-y-3">
            {HOARDING_STATUSES.map((s) => (
              <li key={s}>
                <div className="flex justify-between text-sm"><span>{HOARDING_STATUS_META[s].label}</span><b>{statusCounts[s]}</b></div>
                <div className="mt-1 h-2 rounded-full bg-navy-50">
                  <div className="h-2 rounded-full" style={{ width: `${total ? (statusCounts[s] / total) * 100 : 0}%`, backgroundColor: HOARDING_STATUS_META[s].color }} />
                </div>
              </li>
            ))}
          </ul>
          <Link href="/admin/map" className="mt-5 inline-flex items-center gap-1 text-sm font-semibold text-navy-800 hover:text-gold-700">Open map <ArrowRight className="size-4" /></Link>

          <div className="mt-6 rounded-xl bg-navy-50 p-4 text-sm">
            <div className="flex items-center justify-between">
              <span className="font-semibold">Bus shelters</span>
              <Link href="/admin/bus-shelters" className="text-xs font-semibold text-navy-700 hover:underline">Manage</Link>
            </div>
            <p className="mt-1 text-navy-600">
              {liveShelters.length} shelter{liveShelters.length === 1 ? "" : "s"} · {freePanels} of {shelterPanels.length} panel{shelterPanels.length === 1 ? "" : "s"} available
            </p>
          </div>

          <h3 className="mt-8 flex items-center gap-2 font-display text-base font-semibold">
            <ShieldAlert className="size-4 text-amber-600" /> Permission renewals
          </h3>
          <p className="text-xs text-navy-500">Expired, or expiring in the next {PERMISSION_WARNING_DAYS} days</p>
          <ul className="mt-3 divide-y divide-navy-50">
            {renewals.map((h) => (
              <li key={h.id} className="flex items-center justify-between gap-3 py-2 text-sm">
                <Link href={h.href} className="min-w-0 truncate hover:underline">
                  <span className="font-semibold text-gold-700">{h.code}</span> {h.name}
                </Link>
                <span className={`text-xs whitespace-nowrap ${h.state === "expired" ? "font-semibold text-rose-700" : "text-amber-700"}`}>
                  {h.state === "expired" ? "Expired" : "Expires"} {formatDate(h.permission_expiry)}
                </span>
              </li>
            ))}
            {!renewals.length ? <li className="py-2 text-sm text-navy-500">Nothing due.</li> : null}
          </ul>
          {unrecorded ? (
            <p className="mt-2 text-xs text-navy-500">{unrecorded} site{unrecorded === 1 ? " has" : "s have"} no permission details recorded yet.</p>
          ) : null}
        </section>
      </div>

      <div className="mt-6 grid gap-6 lg:grid-cols-2">
        <section className="card p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Latest enquiries</h2>
            <Link href="/admin/enquiries" className="text-sm font-semibold text-navy-700 hover:underline">View all</Link>
          </div>
          <ul className="mt-4 divide-y divide-navy-50">
            {((recent ?? []) as Enquiry[]).map((e) => (
              <li key={e.id} className="flex items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <Link href={`/admin/enquiries/${e.id}`} className="font-semibold hover:underline">{e.company}</Link>
                  <p className="text-xs text-navy-400">{e.code} · {formatDate(e.created_at)}</p>
                </div>
                <EnquiryStatusBadge status={e.status} />
              </li>
            ))}
            {!recent?.length ? <li className="py-3 text-sm text-navy-500">No enquiries yet.</li> : null}
          </ul>
        </section>
        <section className="card p-6">
          <div className="flex items-center justify-between">
            <h2 className="font-display text-lg font-semibold">Current & upcoming campaigns</h2>
            <Link href="/admin/bookings" className="text-sm font-semibold text-navy-700 hover:underline">Calendar</Link>
          </div>
          <ul className="mt-4 divide-y divide-navy-50">
            {upcoming.map((u, i) => (
              <li key={`${u.bookings?.id}-${i}`} className="flex items-center justify-between gap-3 py-3 text-sm">
                <div>
                  <Link href={`/admin/bookings/${u.bookings?.id}`} className="font-semibold hover:underline">{u.bookings?.clients?.company ?? u.bookings?.code}</Link>
                  <p className="text-xs text-navy-400">{u.hoardings?.code} · {u.hoardings?.name}</p>
                </div>
                <span className="text-xs whitespace-nowrap text-navy-600">{formatDateRange(u.start_date, u.end_date)}</span>
              </li>
            ))}
            {!upcoming.length ? <li className="py-3 text-sm text-navy-500">No current or upcoming campaigns.</li> : null}
          </ul>
        </section>
      </div>
    </>
  );
}
