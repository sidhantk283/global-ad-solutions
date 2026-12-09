import Link from "next/link";
import { notFound } from "next/navigation";
import { ExternalLink, Trash2 } from "lucide-react";
import { ActionButton } from "@/components/admin/action-button";
import { BookingStatusBadge } from "@/components/ui/badges";
import { buttonClass } from "@/components/ui/button";
import { Alert, PageHeader } from "@/components/ui/misc";
import { requireStaff } from "@/lib/auth";
import { getFilterOptions, getHoardingById } from "@/lib/data/hoardings";
import { getSettings } from "@/lib/data/settings";
import { formatDateRange, formatINR } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { BookingStatus } from "@/lib/types";
import { deleteHoarding } from "../actions";
import { HoardingForm } from "../hoarding-form";
import { PhotoManager } from "../photo-manager";

export const metadata = { title: "Edit hoarding" };

export default async function EditHoardingPage({ params, searchParams }: PageProps<"/admin/hoardings/[id]">) {
  const session = await requireStaff();
  const { id } = await params;
  const sp = await searchParams;
  const hoarding = await getHoardingById(id);
  if (!hoarding) notFound();

  const supabase = await createClient();
  const [options, settings, { data: bookings }] = await Promise.all([
    getFilterOptions(),
    getSettings(),
    supabase
      .from("booking_hoardings")
      .select("id, start_date, end_date, monthly_rate, is_active, bookings(id, code, status, clients(company))")
      .eq("hoarding_id", id)
      .order("start_date", { ascending: false }),
  ]);

  return (
    <>
      <PageHeader
        title={hoarding.name}
        description={`${hoarding.code} · ${hoarding.district || hoarding.city}`}
        actions={
          <>
            <Link href={`/hoardings/${hoarding.code}`} target="_blank" className={buttonClass("outline")}>
              <ExternalLink className="size-4" /> Public page
            </Link>
            {session.isAdmin ? (
              <ActionButton
                variant="danger"
                action={deleteHoarding.bind(null, hoarding.id)}
                confirmText={`Delete ${hoarding.code}? This removes its photos permanently.`}
                redirectTo="/admin/hoardings"
              >
                <Trash2 className="size-4" /> Delete
              </ActionButton>
            ) : null}
          </>
        }
      />
      <div className="space-y-6">
        {sp.created ? <Alert tone="success">Hoarding created. Now add photographs below.</Alert> : null}
        <PhotoManager hoardingId={hoarding.id} photos={hoarding.hoarding_photos} canEdit={session.canEdit} />

        <section className="card p-6">
          <h2 className="font-display text-lg font-semibold">Booking history</h2>
          {bookings?.length ? (
            <table className="table-base mt-4">
              <thead><tr><th>Booking</th><th>Client</th><th>Dates</th><th className="text-right">Rate</th><th>Status</th></tr></thead>
              <tbody>
                {bookings.map((b) => {
                  const booking = b.bookings as unknown as { id: string; code: string; status: BookingStatus; clients: { company: string } | null } | null;
                  return (
                    <tr key={b.id} className={b.is_active ? "" : "opacity-50"}>
                      <td><Link href={`/admin/bookings/${booking?.id}`} className="font-medium hover:underline">{booking?.code}</Link></td>
                      <td>{booking?.clients?.company}</td>
                      <td>{formatDateRange(b.start_date, b.end_date)}</td>
                      <td className="text-right">{formatINR(Number(b.monthly_rate))}</td>
                      <td>{booking ? <BookingStatusBadge status={booking.status} /> : null}</td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          ) : (
            <p className="mt-2 text-sm text-navy-500">No bookings yet.</p>
          )}
        </section>

        {session.canEdit ? (
          <HoardingForm hoarding={hoarding} districts={options.districts} roads={options.roads} defaultGst={settings.default_gst_percent} />
        ) : null}
      </div>
    </>
  );
}
