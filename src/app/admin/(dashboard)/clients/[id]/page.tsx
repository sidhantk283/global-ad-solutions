import Link from "next/link";
import { notFound } from "next/navigation";
import { Archive, ArchiveRestore, CalendarPlus, FilePlus2, Inbox, FileText, CalendarCheck } from "lucide-react";
import { ActionButton } from "@/components/admin/action-button";
import { BookingStatusBadge, EnquiryStatusBadge, ProposalStatusBadge, Tag } from "@/components/ui/badges";
import { ButtonLink } from "@/components/ui/button";
import { Alert, DetailRow, PageHeader } from "@/components/ui/misc";
import { requireStaff } from "@/lib/auth";
import { formatDate, formatDateRange, formatINR } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Booking, Client, Enquiry, Proposal } from "@/lib/types";
import { setClientArchived } from "../actions";
import { ClientForm } from "../client-form";

export const metadata = { title: "Client" };

type TimelineItem =
  | { kind: "enquiry"; date: string; item: Enquiry }
  | { kind: "proposal"; date: string; item: Proposal }
  | { kind: "booking"; date: string; item: Booking };

export default async function ClientDetailPage({ params }: PageProps<"/admin/clients/[id]">) {
  const session = await requireStaff();
  const { id } = await params;
  const supabase = await createClient();

  const [{ data: client }, { data: enquiries }, { data: proposals }, { data: bookings }] = await Promise.all([
    supabase.from("clients").select("*").eq("id", id).maybeSingle<Client>(),
    supabase.from("enquiries").select("*").eq("client_id", id).order("created_at", { ascending: false }),
    supabase.from("pitch_proposals").select("*").eq("client_id", id).order("created_at", { ascending: false }),
    supabase.from("bookings").select("*").eq("client_id", id).order("created_at", { ascending: false }),
  ]);
  if (!client) notFound();

  const timeline: TimelineItem[] = [
    ...((enquiries ?? []) as Enquiry[]).map((e) => ({ kind: "enquiry" as const, date: e.created_at, item: e })),
    ...((proposals ?? []) as Proposal[]).map((p) => ({ kind: "proposal" as const, date: p.created_at, item: p })),
    ...((bookings ?? []) as Booking[]).map((b) => ({ kind: "booking" as const, date: b.created_at, item: b })),
  ].sort((a, b) => b.date.localeCompare(a.date));

  const bookedValue = ((bookings ?? []) as Booking[]).filter((b) => b.status !== "cancelled").reduce((s, b) => s + Number(b.total_amount), 0);

  return (
    <>
      <PageHeader
        title={client.company}
        description={[client.brand, client.contact_name].filter(Boolean).join(" · ")}
        actions={
          session.canEdit ? (
            <>
              <ButtonLink href={`/admin/proposals/new?client=${client.id}`} variant="gold"><FilePlus2 className="size-4" /> New pitch</ButtonLink>
              <ButtonLink href={`/admin/bookings/new?client=${client.id}`} variant="outline"><CalendarPlus className="size-4" /> New booking</ButtonLink>
              <ActionButton action={setClientArchived.bind(null, client.id, !client.archived_at)} confirmText={client.archived_at ? undefined : "Archive this client?"}>
                {client.archived_at ? <><ArchiveRestore className="size-4" /> Restore</> : <><Archive className="size-4" /> Archive</>}
              </ActionButton>
            </>
          ) : null
        }
      />
      {client.archived_at ? <div className="mb-6"><Alert tone="warning">Archived on {formatDate(client.archived_at)}.</Alert></div> : null}

      <div className="grid gap-6 lg:grid-cols-[1fr_1.4fr]">
        <div className="space-y-6">
          <section className="card p-6">
            <h2 className="font-display text-lg font-semibold">Profile</h2>
            <dl className="mt-3">
              <DetailRow label="Phone">{client.phone ? <a href={`tel:${client.phone}`}>{client.phone}</a> : "—"}</DetailRow>
              <DetailRow label="Email">{client.email ? <a href={`mailto:${client.email}`}>{client.email}</a> : "—"}</DetailRow>
              <DetailRow label="GSTIN">{client.gstin || "—"}</DetailRow>
              <DetailRow label="Address">{client.address || "—"}</DetailRow>
              <DetailRow label="Booked value">{formatINR(bookedValue)}</DetailRow>
            </dl>
            {client.tags.length ? <div className="mt-4 flex flex-wrap gap-1">{client.tags.map((t) => <Tag key={t}>{t}</Tag>)}</div> : null}
            {client.extra_contacts.length ? (
              <div className="mt-5">
                <p className="label">Other contacts</p>
                <ul className="space-y-1 text-sm">
                  {client.extra_contacts.map((c, i) => (
                    <li key={i}><b>{c.name}</b> {c.role ? <span className="text-navy-400">({c.role})</span> : null} <span className="text-navy-500">{[c.phone, c.email].filter(Boolean).join(" · ")}</span></li>
                  ))}
                </ul>
              </div>
            ) : null}
            {client.notes ? <p className="mt-5 rounded-lg bg-navy-50 p-3 text-sm whitespace-pre-line text-navy-700">{client.notes}</p> : null}
          </section>
          {session.canEdit ? <ClientForm client={client} /> : null}
        </div>

        <section className="card p-6">
          <h2 className="font-display text-lg font-semibold">Timeline</h2>
          {timeline.length === 0 ? (
            <p className="mt-3 text-sm text-navy-500">No activity yet. Create a pitch to get started.</p>
          ) : (
            <ol className="relative mt-6 space-y-6 border-l border-navy-100 pl-6">
              {timeline.map((t) => (
                <li key={`${t.kind}-${t.item.id}`} className="relative">
                  <span className="absolute top-0.5 -left-[35px] grid size-6 place-items-center rounded-full bg-navy-950 text-gold-500">
                    {t.kind === "enquiry" ? <Inbox className="size-3" /> : t.kind === "proposal" ? <FileText className="size-3" /> : <CalendarCheck className="size-3" />}
                  </span>
                  <p className="text-xs text-navy-400">{formatDate(t.date)}</p>
                  {t.kind === "enquiry" ? (
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <Link href={`/admin/enquiries/${t.item.id}`} className="font-semibold hover:underline">Enquiry {t.item.code}</Link>
                      <EnquiryStatusBadge status={t.item.status} />
                      <span className="text-sm text-navy-500">{formatDateRange(t.item.start_date, t.item.end_date)}</span>
                    </div>
                  ) : t.kind === "proposal" ? (
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <Link href={`/admin/proposals/${t.item.id}`} className="font-semibold hover:underline">Pitch {t.item.code} v{t.item.version}</Link>
                      <ProposalStatusBadge status={t.item.status} />
                      <span className="text-sm text-navy-500">{t.item.title}</span>
                    </div>
                  ) : (
                    <div className="mt-1 flex flex-wrap items-center gap-2">
                      <Link href={`/admin/bookings/${t.item.id}`} className="font-semibold hover:underline">Booking {t.item.code}</Link>
                      <BookingStatusBadge status={t.item.status} />
                      <span className="text-sm text-navy-500">{formatINR(Number(t.item.total_amount))}</span>
                    </div>
                  )}
                </li>
              ))}
            </ol>
          )}
        </section>
      </div>
    </>
  );
}
