import Link from "next/link";
import { Download, Plus } from "lucide-react";
import { BookingTimeline, type TimelineRow } from "@/components/admin/booking-timeline";
import { BookingStatusBadge } from "@/components/ui/badges";
import { ButtonLink } from "@/components/ui/button";
import { DownloadLink } from "@/components/ui/download-link";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { requireStaff } from "@/lib/auth";
import { formatDate, formatDateRange, formatINR, todayISO } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { BookingStatus } from "@/lib/types";

export const metadata = { title: "Bookings" };

interface BookingRow {
  id: string;
  code: string;
  status: BookingStatus;
  total_amount: number;
  created_at: string;
  clients: { id: string; company: string } | null;
  booking_hoardings: { hoarding_id: string; start_date: string; end_date: string; is_active: boolean; hoardings: { code: string; name: string } | null }[];
}

export default async function BookingsPage() {
  const session = await requireStaff();
  const supabase = await createClient();
  const { data } = await supabase
    .from("bookings")
    .select("id, code, status, total_amount, created_at, clients(id, company), booking_hoardings(hoarding_id, start_date, end_date, is_active, hoardings(code, name))")
    .order("created_at", { ascending: false })
    .limit(300);
  const bookings = (data ?? []) as unknown as BookingRow[];

  const today = todayISO();
  const timeline = new Map<string, TimelineRow>();
  for (const b of bookings) {
    if (b.status === "cancelled") continue;
    for (const bh of b.booking_hoardings) {
      if (!bh.is_active || bh.end_date < today) continue;
      const row = timeline.get(bh.hoarding_id) ?? { hoardingId: bh.hoarding_id, code: bh.hoardings?.code ?? "", name: bh.hoardings?.name ?? "", bars: [] };
      row.bars.push({ start: bh.start_date, end: bh.end_date, label: b.clients?.company ?? b.code, href: `/admin/bookings/${b.id}` });
      timeline.set(bh.hoarding_id, row);
    }
  }
  const timelineRows = [...timeline.values()].sort((a, b) => a.code.localeCompare(b.code));

  return (
    <>
      <PageHeader
        title="Bookings"
        description="Confirmed campaigns. Overlapping dates on the same hoarding are blocked by the database."
        actions={
          <>
            <DownloadLink href="/api/admin/export/bookings" variant="outline"><Download className="size-4" /> Export</DownloadLink>
            {session.canEdit ? <ButtonLink href="/admin/bookings/new" variant="gold"><Plus className="size-4" /> New booking</ButtonLink> : null}
          </>
        }
      />

      <section className="card mb-6 p-6">
        <h2 className="mb-4 font-display text-lg font-semibold">Upcoming — next 120 days</h2>
        <BookingTimeline rows={timelineRows} from={today} />
      </section>

      {bookings.length === 0 ? (
        <EmptyState title="No bookings yet" description="Confirm a booking from an enquiry, an accepted pitch, or directly." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="table-base">
            <thead><tr><th>Booking</th><th>Client</th><th>Hoardings</th><th>Dates</th><th className="text-right">Value</th><th>Status</th></tr></thead>
            <tbody>
              {bookings.map((b) => {
                const starts = b.booking_hoardings.map((x) => x.start_date).sort();
                const ends = b.booking_hoardings.map((x) => x.end_date).sort();
                return (
                  <tr key={b.id} className="hover:bg-navy-50/40">
                    <td><Link href={`/admin/bookings/${b.id}`} className="font-semibold hover:underline">{b.code}</Link><p className="text-xs text-navy-400">{formatDate(b.created_at)}</p></td>
                    <td>{b.clients ? <Link href={`/admin/clients/${b.clients.id}`} className="hover:underline">{b.clients.company}</Link> : "—"}</td>
                    <td className="text-xs text-navy-600">{b.booking_hoardings.map((x) => x.hoardings?.code).join(", ")}</td>
                    <td className="whitespace-nowrap text-navy-600">{formatDateRange(starts[0], ends.at(-1))}</td>
                    <td className="text-right font-medium">{formatINR(Number(b.total_amount))}</td>
                    <td><BookingStatusBadge status={b.status} /></td>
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
