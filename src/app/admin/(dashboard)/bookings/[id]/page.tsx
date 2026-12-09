import Link from "next/link";
import { notFound } from "next/navigation";
import { ActionButton } from "@/components/admin/action-button";
import { BookingStatusBadge } from "@/components/ui/badges";
import { DetailRow, PageHeader } from "@/components/ui/misc";
import { requireStaff } from "@/lib/auth";
import { formatDate, formatDateRange, formatINR, formatNumber } from "@/lib/format";
import { campaignDays, campaignMonths } from "@/lib/pricing";
import { createClient } from "@/lib/supabase/server";
import type { BookingStatus } from "@/lib/types";
import { setBookingStatus } from "../actions";

export const metadata = { title: "Booking" };

export default async function BookingDetailPage({ params }: PageProps<"/admin/bookings/[id]">) {
  const session = await requireStaff();
  const { id } = await params;
  const supabase = await createClient();
  const { data } = await supabase
    .from("bookings")
    .select("*, clients(id, company), enquiries(id, code), pitch_proposals(id, code, version), booking_hoardings(id, start_date, end_date, monthly_rate, is_active, hoardings(id, code, name))")
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();

  const b = data as unknown as {
    id: string;
    code: string;
    status: BookingStatus;
    notes: string;
    total_amount: number;
    created_at: string;
    clients: { id: string; company: string };
    enquiries: { id: string; code: string } | null;
    pitch_proposals: { id: string; code: string; version: number } | null;
    booking_hoardings: { id: string; start_date: string; end_date: string; monthly_rate: number; is_active: boolean; hoardings: { id: string; code: string; name: string } }[];
  };

  return (
    <>
      <PageHeader
        title={`Booking ${b.code}`}
        description={`Created ${formatDate(b.created_at)}`}
        actions={
          session.canEdit ? (
            <>
              {b.status === "confirmed" ? (
                <>
                  <ActionButton action={setBookingStatus.bind(null, b.id, "completed")}>Mark completed</ActionButton>
                  <ActionButton variant="danger" action={setBookingStatus.bind(null, b.id, "cancelled")} confirmText="Cancel this booking and release its dates?">
                    Cancel booking
                  </ActionButton>
                </>
              ) : b.status === "cancelled" ? (
                <ActionButton action={setBookingStatus.bind(null, b.id, "confirmed")}>Re-confirm</ActionButton>
              ) : null}
            </>
          ) : null
        }
      />
      <div className="grid gap-6 lg:grid-cols-[1fr_2fr]">
        <section className="card p-6">
          <div className="flex items-center justify-between"><h2 className="font-display text-lg font-semibold">Summary</h2><BookingStatusBadge status={b.status} /></div>
          <dl className="mt-4">
            <DetailRow label="Client"><Link href={`/admin/clients/${b.clients.id}`} className="underline">{b.clients.company}</Link></DetailRow>
            {b.enquiries ? <DetailRow label="Enquiry"><Link href={`/admin/enquiries/${b.enquiries.id}`} className="underline">{b.enquiries.code}</Link></DetailRow> : null}
            {b.pitch_proposals ? <DetailRow label="Proposal"><Link href={`/admin/proposals/${b.pitch_proposals.id}`} className="underline">{b.pitch_proposals.code} v{b.pitch_proposals.version}</Link></DetailRow> : null}
            <DetailRow label="Rental value">{formatINR(Number(b.total_amount))}</DetailRow>
          </dl>
          {b.notes ? <p className="mt-4 rounded-lg bg-navy-50 p-3 text-sm">{b.notes}</p> : null}
        </section>
        <section className="card p-6">
          <h2 className="font-display text-lg font-semibold">Hoardings</h2>
          <table className="table-base mt-4">
            <thead><tr><th>Hoarding</th><th>Dates</th><th className="text-right">Rate / month</th><th className="text-right">Amount</th></tr></thead>
            <tbody>
              {b.booking_hoardings.map((bh) => (
                <tr key={bh.id} className={bh.is_active ? "" : "opacity-50 line-through"}>
                  <td><Link href={`/admin/hoardings/${bh.hoardings.id}`} className="font-semibold hover:underline">{bh.hoardings.code}</Link> · {bh.hoardings.name}</td>
                  <td className="whitespace-nowrap">{formatDateRange(bh.start_date, bh.end_date)}<p className="text-xs text-navy-400">{campaignDays(bh.start_date, bh.end_date)} days</p></td>
                  <td className="text-right">{formatINR(Number(bh.monthly_rate))}</td>
                  <td className="text-right">{formatINR(Number(bh.monthly_rate) * campaignMonths(bh.start_date, bh.end_date))}</td>
                </tr>
              ))}
            </tbody>
          </table>
          <p className="mt-3 text-xs text-navy-400">Amounts are pro-rata on a 30-day month ({formatNumber(30)} days = 1 month), excluding GST.</p>
        </section>
      </div>
    </>
  );
}
