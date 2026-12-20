import Image from "next/image";
import Link from "next/link";
import { notFound } from "next/navigation";
import { CalendarPlus, Copy, FileDown, Pencil, Presentation, Send, ThumbsDown, ThumbsUp, Trash2 } from "lucide-react";
import { ActionButton } from "@/components/admin/action-button";
import { PhotoPlaceholder } from "@/components/public/hoarding-card";
import { HoardingStatusBadge, ProposalStatusBadge } from "@/components/ui/badges";
import { ButtonLink } from "@/components/ui/button";
import { DownloadLink } from "@/components/ui/download-link";
import { DetailRow, PageHeader } from "@/components/ui/misc";
import { requireStaff } from "@/lib/auth";
import { formatDate, formatDateRange, formatINR, formatNumber, formatSize } from "@/lib/format";
import { locationLabel, primaryPhoto } from "@/lib/hoarding-view";
import { loadProposalBundle } from "@/lib/proposal/data";
import { createClient } from "@/lib/supabase/server";
import { createProposalVersion, deleteProposal, setProposalStatus } from "../actions";
import { SharePanel } from "./share-panel";

export const metadata = { title: "Pitch proposal" };

export default async function ProposalDetailPage({ params }: PageProps<"/admin/proposals/[id]">) {
  const session = await requireStaff();
  const { id } = await params;
  const bundle = await loadProposalBundle(id);
  if (!bundle) notFound();
  const { proposal, client, sites, totals, settings } = bundle;

  const supabase = await createClient();
  const { data: versions } = await supabase
    .from("pitch_proposals")
    .select("id, version, status, created_at")
    .eq("code", proposal.code)
    .order("version", { ascending: false });

  const shareText = [
    `Dear ${client.contact_name || client.company},`,
    "",
    `Please find our proposal "${proposal.title}" (${proposal.code} v${proposal.version}) for your campaign ${formatDateRange(proposal.start_date, proposal.end_date)}.`,
    "",
    ...sites.map((s) => `${s.index}. ${s.hoarding.code} – ${s.hoarding.name}, ${locationLabel(s.hoarding)} (${formatSize(s.hoarding.width_ft, s.hoarding.height_ft)}) – ${formatINR(s.monthlyRate)}/month`),
    "",
    `Estimated campaign value: ${formatINR(totals.subtotal)} + GST ${formatINR(totals.gst)} = ${formatINR(totals.total)}`,
    "",
    "Availability is held subject to confirmation. Happy to walk you through the sites.",
    "",
    `Regards,\n${[settings.contact_person && [settings.contact_person, settings.contact_title].filter(Boolean).join(", "), settings.company_name, settings.phone, settings.email].filter(Boolean).join("\n")}`,
  ].join("\n");

  const editable = session.canEdit;

  return (
    <>
      <PageHeader
        title={proposal.title}
        description={`${proposal.code} · version ${proposal.version} · ${client.company}`}
        actions={
          <>
            <DownloadLink href={`/api/admin/proposals/${proposal.id}/pdf`} variant="primary"><FileDown className="size-4" /> Download PDF</DownloadLink>
            <DownloadLink href={`/api/admin/proposals/${proposal.id}/pptx`} variant="outline"><Presentation className="size-4" /> Download PPTX</DownloadLink>
            {editable && proposal.status === "draft" ? <ButtonLink href={`/admin/proposals/${proposal.id}/edit`} variant="outline"><Pencil className="size-4" /> Edit</ButtonLink> : null}
          </>
        }
      />

      <div className="grid gap-6 lg:grid-cols-[1.6fr_1fr]">
        <div className="space-y-6">
          <section className="card p-6">
            <div className="flex items-center justify-between"><h2 className="font-display text-lg font-semibold">Overview</h2><ProposalStatusBadge status={proposal.status} /></div>
            <dl className="mt-4">
              <DetailRow label="Client"><Link href={`/admin/clients/${client.id}`} className="underline">{client.company}</Link></DetailRow>
              <DetailRow label="Campaign">{formatDateRange(proposal.start_date, proposal.end_date)} · {totals.days} days</DetailRow>
              <DetailRow label="Rental (pro-rata)">{formatINR(totals.subtotal)}</DetailRow>
              <DetailRow label="GST">{formatINR(totals.gst)}</DetailRow>
              <DetailRow label="Estimated total"><span className="text-lg">{formatINR(totals.total)}</span></DetailRow>
              {proposal.sent_at ? <DetailRow label="Sent">{formatDate(proposal.sent_at)}</DetailRow> : null}
            </dl>
            {proposal.brief ? <p className="mt-4 text-sm whitespace-pre-line text-navy-700"><b>Brief:</b> {proposal.brief}</p> : null}
            {proposal.notes ? <p className="mt-2 text-sm whitespace-pre-line text-navy-700"><b>Why these sites:</b> {proposal.notes}</p> : null}
          </section>

          <section className="card p-6">
            <h2 className="font-display text-lg font-semibold">Sites ({sites.length})</h2>
            <ul className="mt-4 space-y-3">
              {sites.map((s) => {
                const photo = primaryPhoto(s.hoarding);
                return (
                  <li key={s.hoarding.id} className="flex gap-4 rounded-xl border border-navy-100 p-3">
                    <div className="relative h-20 w-28 shrink-0 overflow-hidden rounded-lg bg-navy-100">
                      {photo ? <Image src={photo} alt="" fill sizes="112px" className="object-cover" /> : <PhotoPlaceholder label={s.hoarding.code} />}
                    </div>
                    <div className="min-w-0 flex-1 text-sm">
                      <p><b>{s.index}. {s.hoarding.code}</b> · {s.hoarding.name}</p>
                      <p className="text-xs text-navy-500">{locationLabel(s.hoarding)} · {formatSize(s.hoarding.width_ft, s.hoarding.height_ft)} · {formatNumber(s.hoarding.area_sqft)} sq.ft</p>
                      {s.note ? <p className="mt-1 text-xs text-navy-600 italic">{s.note}</p> : null}
                      <div className="mt-1"><HoardingStatusBadge status={s.hoarding.status} /></div>
                    </div>
                    <div className="text-right text-sm">
                      <p className="font-semibold">{formatINR(s.monthlyRate)}<span className="text-xs font-normal text-navy-400">/mo</span></p>
                      <p className="text-xs text-navy-500">{formatINR(s.amount)} total</p>
                    </div>
                  </li>
                );
              })}
            </ul>
          </section>
        </div>

        <div className="space-y-6">
          {editable ? (
            <section className="card space-y-3 p-6">
              <h2 className="font-display text-lg font-semibold">Workflow</h2>
              <div className="flex flex-wrap gap-2">
                {proposal.status === "draft" ? <ActionButton variant="gold" action={setProposalStatus.bind(null, proposal.id, "sent")}><Send className="size-4" /> Mark as sent</ActionButton> : null}
                {proposal.status === "sent" ? (
                  <>
                    <ActionButton action={setProposalStatus.bind(null, proposal.id, "accepted")}><ThumbsUp className="size-4" /> Accepted</ActionButton>
                    <ActionButton action={setProposalStatus.bind(null, proposal.id, "rejected")}><ThumbsDown className="size-4" /> Rejected</ActionButton>
                  </>
                ) : null}
                {proposal.status === "sent" || proposal.status === "accepted" ? (
                  <ButtonLink href={`/admin/bookings/new?proposal=${proposal.id}`} variant="primary"><CalendarPlus className="size-4" /> Confirm booking</ButtonLink>
                ) : null}
                <ActionButton action={createProposalVersion.bind(null, proposal.id)}><Copy className="size-4" /> New version</ActionButton>
                {proposal.status === "draft" ? (
                  <ActionButton variant="ghost" action={deleteProposal.bind(null, proposal.id)} confirmText="Delete this draft?" redirectTo="/admin/proposals"><Trash2 className="size-4" /> Delete</ActionButton>
                ) : null}
              </div>
              <p className="text-xs text-navy-400">Draft → Sent → Accepted / Rejected. Sent proposals are locked; create a new version to revise.</p>
            </section>
          ) : null}

          <SharePanel text={shareText} phone={client.phone} email={client.email} subject={`${settings.company_name} – ${proposal.title}`} />

          {versions && versions.length > 1 ? (
            <section className="card p-6">
              <h2 className="font-display text-lg font-semibold">Versions</h2>
              <ul className="mt-3 space-y-2 text-sm">
                {versions.map((v) => (
                  <li key={v.id} className="flex items-center justify-between">
                    <Link href={`/admin/proposals/${v.id}`} className={v.id === proposal.id ? "font-semibold" : "hover:underline"}>v{v.version} · {formatDate(v.created_at)}</Link>
                    <ProposalStatusBadge status={v.status} />
                  </li>
                ))}
              </ul>
            </section>
          ) : null}
        </div>
      </div>
    </>
  );
}
