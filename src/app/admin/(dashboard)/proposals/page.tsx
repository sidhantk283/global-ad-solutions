import Link from "next/link";
import { Plus } from "lucide-react";
import { ProposalStatusBadge } from "@/components/ui/badges";
import { ButtonLink } from "@/components/ui/button";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { requireStaff } from "@/lib/auth";
import { formatDate, formatDateRange } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Proposal } from "@/lib/types";

export const metadata = { title: "Pitch proposals" };

export default async function ProposalsPage() {
  const session = await requireStaff();
  const supabase = await createClient();
  const { data } = await supabase
    .from("pitch_proposals")
    .select("*, clients(id, company), proposal_items(count)")
    .order("created_at", { ascending: false })
    .limit(300);
  const proposals = (data ?? []) as (Proposal & { clients: { id: string; company: string } | null; proposal_items: { count: number }[] })[];

  return (
    <>
      <PageHeader
        title="Pitch proposals"
        description="Branded PDF and PowerPoint pitch packs built from available inventory."
        actions={session.canEdit ? <ButtonLink href="/admin/proposals/new" variant="gold"><Plus className="size-4" /> New pitch pack</ButtonLink> : null}
      />
      {proposals.length === 0 ? (
        <EmptyState title="No proposals yet" description="Build your first pitch pack: choose a client, campaign dates and available hoardings." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="table-base">
            <thead><tr><th>Proposal</th><th>Client</th><th>Title</th><th>Campaign</th><th className="text-center">Sites</th><th>Status</th></tr></thead>
            <tbody>
              {proposals.map((p) => (
                <tr key={p.id} className="hover:bg-navy-50/40">
                  <td><Link href={`/admin/proposals/${p.id}`} className="font-semibold hover:underline">{p.code} <span className="text-navy-400">v{p.version}</span></Link><p className="text-xs text-navy-400">{formatDate(p.created_at)}</p></td>
                  <td>{p.clients ? <Link href={`/admin/clients/${p.clients.id}`} className="hover:underline">{p.clients.company}</Link> : "—"}</td>
                  <td className="max-w-xs truncate text-navy-600">{p.title}</td>
                  <td className="whitespace-nowrap text-navy-600">{formatDateRange(p.start_date, p.end_date)}</td>
                  <td className="text-center">{p.proposal_items[0]?.count ?? 0}</td>
                  <td><ProposalStatusBadge status={p.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
