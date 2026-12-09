import { notFound, redirect } from "next/navigation";
import { PageHeader } from "@/components/ui/misc";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { loadBuilderData } from "../../builder-data";
import { ProposalBuilder } from "../../proposal-builder";

export const metadata = { title: "Edit pitch pack" };

export default async function EditProposalPage({ params }: PageProps<"/admin/proposals/[id]/edit">) {
  const session = await requireStaff();
  const { id } = await params;
  if (!session.canEdit) redirect(`/admin/proposals/${id}`);
  const supabase = await createClient();
  const { data: proposal } = await supabase.from("pitch_proposals").select("*, proposal_items(*)").eq("id", id).maybeSingle();
  if (!proposal) notFound();
  if (proposal.status !== "draft") redirect(`/admin/proposals/${id}`);

  const data = await loadBuilderData();
  const items = [...(proposal.proposal_items as { hoarding_id: string; monthly_rate: number; note: string; sort_order: number }[])]
    .sort((a, b) => a.sort_order - b.sort_order)
    .map((i) => ({ hoarding_id: i.hoarding_id, monthly_rate: Number(i.monthly_rate), note: i.note }));

  return (
    <>
      <PageHeader title={`Edit ${proposal.code} v${proposal.version}`} />
      <ProposalBuilder
        {...data}
        editId={id}
        initial={{
          client_id: proposal.client_id,
          enquiry_id: proposal.enquiry_id,
          title: proposal.title,
          brief: proposal.brief,
          notes: proposal.notes,
          start_date: proposal.start_date,
          end_date: proposal.end_date,
          items,
        }}
      />
    </>
  );
}
