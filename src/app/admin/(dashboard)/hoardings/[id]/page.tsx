import Link from "next/link";
import { notFound } from "next/navigation";
import { Archive, ArchiveRestore, ExternalLink, ShieldCheck, ShieldOff } from "lucide-react";
import { ActionButton } from "@/components/admin/action-button";
import { BookingStatusBadge, PermissionBadge } from "@/components/ui/badges";
import { buttonClass } from "@/components/ui/button";
import { Alert, PageHeader } from "@/components/ui/misc";
import { requireStaff } from "@/lib/auth";
import { getFilterOptions, getHoardingById } from "@/lib/data/hoardings";
import { getSettings } from "@/lib/data/settings";
import { formatDate, formatDateRange, formatINR, todayISO } from "@/lib/format";
import { isPermissionVerified, PERMISSION_LABELS, permissionState } from "@/lib/permissions";
import { createClient } from "@/lib/supabase/server";
import type { BookingStatus } from "@/lib/types";
import { archiveHoarding, restoreHoarding, setPermissionVerified } from "../actions";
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

  const today = todayISO();
  const permState = permissionState(hoarding, today);
  const verified = isPermissionVerified(hoarding, today);
  const canVerify = hoarding.permission_status === "approved" && Boolean(hoarding.permission_number.trim()) && permState !== "expired";
  const archived = Boolean(hoarding.archived_at);

  return (
    <>
      <PageHeader
        title={hoarding.name}
        description={`${hoarding.code} · ${hoarding.district || hoarding.city}${hoarding.previous_codes.length ? ` · formerly ${hoarding.previous_codes.join(", ")}` : ""}`}
        actions={
          <>
            {archived ? null : (
              <Link href={`/hoardings/${hoarding.code}`} target="_blank" className={buttonClass("outline")}>
                <ExternalLink className="size-4" /> Public page
              </Link>
            )}
            {session.isAdmin ? (
              archived ? (
                <ActionButton action={restoreHoarding.bind(null, hoarding.id)}>
                  <ArchiveRestore className="size-4" /> Restore
                </ActionButton>
              ) : (
                <ActionButton
                  variant="danger"
                  action={archiveHoarding.bind(null, hoarding.id)}
                  confirmText={`Archive ${hoarding.code}? It will be hidden from the website and staff lists. Photos, bookings and proposals are kept, and you can restore it later.`}
                >
                  <Archive className="size-4" /> Archive
                </ActionButton>
              )
            ) : null}
          </>
        }
      />
      <div className="space-y-6">
        {sp.created ? <Alert tone="success">Hoarding created. Now add photographs below.</Alert> : null}
        {archived ? (
          <Alert tone="warning">
            Archived on {formatDate(hoarding.archived_at)}. This hoarding is hidden from the website, proposals and new bookings.
            {session.isAdmin ? " Restore it to bring it back." : ""}
          </Alert>
        ) : null}
        <PhotoManager hoardingId={hoarding.id} photos={hoarding.hoarding_photos} canEdit={session.canEdit} />

        <section className="card p-6">
          <div className="flex flex-wrap items-start justify-between gap-4">
            <div>
              <h2 className="font-display text-lg font-semibold">Permission</h2>
              <div className="mt-2 flex flex-wrap items-center gap-2">
                <PermissionBadge state={permState} verified={verified} />
                {hoarding.permission_status === "approved" && hoarding.permission_expiry ? (
                  <span className="text-sm text-navy-500">valid until {formatDate(hoarding.permission_expiry)}</span>
                ) : null}
              </div>
              <dl className="mt-3 grid gap-x-8 gap-y-1 text-sm sm:grid-cols-2">
                <div><dt className="inline text-navy-500">Status: </dt><dd className="inline">{PERMISSION_LABELS[hoarding.permission_status]}</dd></div>
                <div><dt className="inline text-navy-500">Number: </dt><dd className="inline">{hoarding.permission_number || "—"}</dd></div>
                {hoarding.permission_verified_at ? (
                  <div><dt className="inline text-navy-500">Verified: </dt><dd className="inline">{formatDate(hoarding.permission_verified_at)}</dd></div>
                ) : null}
              </dl>
              {!verified && permState !== "not_required" ? (
                <p className="mt-2 text-xs text-navy-500">
                  The website only shows &ldquo;Permission verified&rdquo; after an administrator has checked the approved permission document.
                </p>
              ) : null}
            </div>
            {session.isAdmin && hoarding.permission_status === "approved" ? (
              hoarding.permission_verified_at ? (
                <ActionButton action={setPermissionVerified.bind(null, hoarding.id, false)} confirmText="Remove the verification mark?">
                  <ShieldOff className="size-4" /> Remove verification
                </ActionButton>
              ) : canVerify ? (
                <ActionButton
                  variant="primary"
                  action={setPermissionVerified.bind(null, hoarding.id, true)}
                  confirmText={`Confirm you have checked permission ${hoarding.permission_number} for ${hoarding.code}.`}
                >
                  <ShieldCheck className="size-4" /> Mark verified
                </ActionButton>
              ) : null
            ) : null}
          </div>
        </section>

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

        {session.canEdit ? <HoardingForm hoarding={hoarding} roads={options.roads} defaultGst={settings.default_gst_percent} /> : null}
      </div>
    </>
  );
}
