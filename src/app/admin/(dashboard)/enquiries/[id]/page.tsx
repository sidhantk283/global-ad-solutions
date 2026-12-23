import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarPlus, FilePlus2, MessageCircle } from "lucide-react";
import { EnquiryStatusBadge, HoardingStatusBadge } from "@/components/ui/badges";
import { ButtonLink, buttonClass } from "@/components/ui/button";
import { Alert, DetailRow, PageHeader } from "@/components/ui/misc";
import { requireStaff } from "@/lib/auth";
import { BRAND } from "@/lib/brand";
import { formatDate, formatDateRange, formatINR, formatSize } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Enquiry, Hoarding, HoardingStatus } from "@/lib/types";
import { whatsappLink } from "@/lib/whatsapp";
import { EnquiryControls } from "./enquiry-controls";

export const metadata = { title: "Enquiry" };

export default async function EnquiryDetailPage({ params }: PageProps<"/admin/enquiries/[id]">) {
  const session = await requireStaff();
  const { id } = await params;
  const supabase = await createClient();

  const { data } = await supabase
    .from("enquiries")
    .select(
      "*, clients(id, company), enquiry_hoardings(monthly_rate, hoardings(*)), enquiry_shelter_items(id, label, monthly_rate, one_time_charges, panel_id, package_id, bus_shelters(id, code, name), shelter_panels(status, width_ft, height_ft), shelter_packages(name))",
    )
    .eq("id", id)
    .maybeSingle();
  if (!data) notFound();

  const enquiry = data as Enquiry & {
    clients: { id: string; company: string } | null;
    enquiry_hoardings: { monthly_rate: number; hoardings: Hoarding }[];
    enquiry_shelter_items: {
      id: string;
      label: string;
      monthly_rate: number;
      one_time_charges: number | null;
      panel_id: string | null;
      package_id: string | null;
      bus_shelters: { id: string; code: string; name: string } | null;
      shelter_panels: { status: HoardingStatus; width_ft: number; height_ft: number } | null;
      shelter_packages: { name: string } | null;
    }[];
  };
  const shelterItems = enquiry.enquiry_shelter_items ?? [];
  const hoardingIds = enquiry.enquiry_hoardings.map((e) => e.hoardings.id);

  const [{ data: clients }, { data: conflicts }] = await Promise.all([
    supabase.from("clients").select("id, company").is("archived_at", null).order("company"),
    enquiry.start_date && enquiry.end_date && hoardingIds.length
      ? supabase
          .from("booking_hoardings")
          .select("hoarding_id, start_date, end_date")
          .in("hoarding_id", hoardingIds)
          .eq("is_active", true)
          .lte("start_date", enquiry.end_date)
          .gte("end_date", enquiry.start_date)
      : Promise.resolve({ data: [] as { hoarding_id: string; start_date: string; end_date: string }[] }),
  ]);
  const conflictMap = new Map<string, { start_date: string; end_date: string }[]>();
  for (const c of conflicts ?? []) conflictMap.set(c.hoarding_id, [...(conflictMap.get(c.hoarding_id) ?? []), c]);

  const hoardingsMonthly = enquiry.enquiry_hoardings.reduce((s, e) => s + Number(e.monthly_rate), 0);
  const sheltersMonthly = shelterItems.reduce((s, e) => s + Number(e.monthly_rate), 0);
  const shelterOneTime = shelterItems.reduce((s, e) => s + Number(e.one_time_charges ?? 0), 0);
  const waDigits = enquiry.phone.replace(/\D/g, "");
  const waNumber = waDigits.length === 10 ? `91${waDigits}` : waDigits;

  return (
    <>
      <PageHeader
        title={`Enquiry ${enquiry.code}`}
        description={`Received ${formatDate(enquiry.created_at)} via ${enquiry.source}`}
        actions={
          <>
            <a href={whatsappLink(waNumber, `Hello ${enquiry.contact_name}, thank you for your enquiry ${enquiry.code} with ${BRAND.name}.`)} target="_blank" rel="noopener noreferrer" className={buttonClass("outline")}>
              <MessageCircle className="size-4" /> WhatsApp client
            </a>
            {session.canEdit && enquiry.clients ? (
              <>
                <ButtonLink href={`/admin/proposals/new?client=${enquiry.clients.id}&enquiry=${enquiry.id}`} variant="gold"><FilePlus2 className="size-4" /> Build pitch</ButtonLink>
                <ButtonLink href={`/admin/bookings/new?client=${enquiry.clients.id}&enquiry=${enquiry.id}`} variant="primary"><CalendarPlus className="size-4" /> Confirm booking</ButtonLink>
              </>
            ) : null}
          </>
        }
      />
      {session.canEdit && !enquiry.clients ? (
        <div className="mb-6"><Alert tone="info">Link this enquiry to a client record to build a pitch or confirm a booking.</Alert></div>
      ) : null}

      <div className="grid gap-6 lg:grid-cols-[1.4fr_1fr]">
        <div className="space-y-6">
          <section className="card p-6">
            <div className="flex items-center justify-between">
              <h2 className="font-display text-lg font-semibold">{enquiry.company}</h2>
              <EnquiryStatusBadge status={enquiry.status} />
            </div>
            <dl className="mt-4">
              <DetailRow label="Contact">{enquiry.contact_name}</DetailRow>
              <DetailRow label="Phone"><a href={`tel:${enquiry.phone}`}>{enquiry.phone}</a></DetailRow>
              <DetailRow label="Email"><a href={`mailto:${enquiry.email}`}>{enquiry.email}</a></DetailRow>
              <DetailRow label="Campaign">{formatDateRange(enquiry.start_date, enquiry.end_date)}</DetailRow>
              <DetailRow label="Budget">{enquiry.budget ? formatINR(Number(enquiry.budget)) : "—"}</DetailRow>
              <DetailRow label="Client record">
                {enquiry.clients ? <Link href={`/admin/clients/${enquiry.clients.id}`} className="underline">{enquiry.clients.company}</Link> : "Not linked"}
              </DetailRow>
            </dl>
            {enquiry.requirements ? (
              <div className="mt-4">
                <p className="label">Requirements</p>
                <p className="rounded-lg bg-navy-50 p-3 text-sm whitespace-pre-line">{enquiry.requirements}</p>
              </div>
            ) : null}
          </section>

          {enquiry.enquiry_hoardings.length ? (
          <section className="card p-6">
            <h2 className="font-display text-lg font-semibold">Requested hoardings</h2>
            <table className="table-base mt-4">
              <thead><tr><th>Hoarding</th><th>Size</th><th className="text-right">Rate quoted</th><th>Now</th></tr></thead>
              <tbody>
                {enquiry.enquiry_hoardings.map(({ hoardings: h, monthly_rate }) => (
                  <tr key={h.id}>
                    <td>
                      <Link href={`/admin/hoardings/${h.id}`} className="font-semibold hover:underline">{h.code}</Link> · {h.name}
                      {conflictMap.get(h.id)?.map((c) => (
                        <p key={c.start_date} className="mt-1 text-xs text-rose-700">Booked {formatDateRange(c.start_date, c.end_date)} — overlaps requested dates</p>
                      ))}
                    </td>
                    <td className="whitespace-nowrap">{formatSize(Number(h.width_ft), Number(h.height_ft))}</td>
                    <td className="text-right">{formatINR(Number(monthly_rate))}</td>
                    <td><HoardingStatusBadge status={h.status} /></td>
                  </tr>
                ))}
              </tbody>
              <tfoot><tr><td colSpan={2} className="font-semibold">Hoardings monthly</td><td className="text-right font-semibold">{formatINR(hoardingsMonthly)}</td><td /></tr></tfoot>
            </table>
          </section>
          ) : null}

          {shelterItems.length ? (
            <section className="card p-6">
              <h2 className="font-display text-lg font-semibold">Requested bus shelter advertising</h2>
              <table className="table-base mt-4">
                <thead><tr><th>Shelter</th><th>Panel / package</th><th className="text-right">Rate quoted</th><th className="text-right">One-time</th><th>Now</th></tr></thead>
                <tbody>
                  {shelterItems.map((item) => (
                    <tr key={item.id}>
                      <td>
                        {item.bus_shelters ? (
                          <>
                            <Link href={`/admin/bus-shelters/${item.bus_shelters.id}`} className="font-semibold hover:underline">{item.bus_shelters.code}</Link> · {item.bus_shelters.name}
                          </>
                        ) : "—"}
                      </td>
                      <td>
                        {item.label}
                        {item.shelter_panels ? (
                          <span className="block text-xs text-navy-500">{formatSize(Number(item.shelter_panels.width_ft), Number(item.shelter_panels.height_ft))}</span>
                        ) : null}
                      </td>
                      <td className="text-right">{formatINR(Number(item.monthly_rate))}</td>
                      <td className="text-right text-navy-600">{item.one_time_charges ? formatINR(Number(item.one_time_charges)) : "—"}</td>
                      <td>{item.shelter_panels ? <HoardingStatusBadge status={item.shelter_panels.status} /> : <span className="text-xs text-navy-400">{item.package_id ? "Package" : "Bus stop"}</span>}</td>
                    </tr>
                  ))}
                </tbody>
                <tfoot>
                  <tr>
                    <td colSpan={2} className="font-semibold">Bus shelters monthly</td>
                    <td className="text-right font-semibold">{formatINR(sheltersMonthly)}</td>
                    <td className="text-right text-navy-600">{shelterOneTime ? formatINR(shelterOneTime) : ""}</td>
                    <td />
                  </tr>
                </tfoot>
              </table>
            </section>
          ) : null}

          {enquiry.enquiry_hoardings.length && shelterItems.length ? (
            <section className="card flex items-center justify-between p-6">
              <span className="font-display text-lg font-semibold">Combined monthly total</span>
              <span className="font-display text-xl font-semibold">{formatINR(hoardingsMonthly + sheltersMonthly)}</span>
            </section>
          ) : null}
        </div>

        <EnquiryControls
          id={enquiry.id}
          status={enquiry.status}
          adminNotes={enquiry.admin_notes}
          clientId={enquiry.client_id}
          clients={clients ?? []}
          canEdit={session.canEdit}
        />
      </div>
    </>
  );
}
