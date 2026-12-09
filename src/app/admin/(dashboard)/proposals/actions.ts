"use server";

import { revalidatePath } from "next/cache";
import { assertCanEdit } from "@/lib/auth";
import { dbError, runAction } from "@/lib/actions";
import { createClient } from "@/lib/supabase/server";
import { PROPOSAL_STATUSES, type ProposalStatus } from "@/lib/types";
import { firstError, proposalSchema } from "@/lib/validation";

export async function createProposal(input: unknown) {
  return runAction(async () => {
    const session = await assertCanEdit();
    const parsed = proposalSchema.safeParse(input);
    if (!parsed.success) throw new Error(firstError(parsed.error));
    const { items, ...proposal } = parsed.data;
    const supabase = await createClient();

    const { data, error } = await supabase
      .from("pitch_proposals")
      .insert({ ...proposal, created_by: session.userId })
      .select("id")
      .single();
    dbError(error);

    const { error: e2 } = await supabase
      .from("proposal_items")
      .insert(items.map((i, idx) => ({ ...i, proposal_id: data!.id, sort_order: idx })));
    if (e2) {
      await supabase.from("pitch_proposals").delete().eq("id", data!.id);
      dbError(e2);
    }
    revalidatePath("/admin/proposals");
    revalidatePath(`/admin/clients/${proposal.client_id}`);
    return { id: data!.id as string };
  }, "Proposal created");
}

export async function setProposalStatus(id: string, status: ProposalStatus) {
  return runAction(async () => {
    await assertCanEdit();
    if (!PROPOSAL_STATUSES.includes(status)) throw new Error("Invalid status");
    const supabase = await createClient();
    const { data, error } = await supabase
      .from("pitch_proposals")
      .update({ status, ...(status === "sent" ? { sent_at: new Date().toISOString() } : {}) })
      .eq("id", id)
      .select("client_id, enquiry_id")
      .single();
    dbError(error);
    if (status === "sent" && data?.enquiry_id) {
      await supabase.from("enquiries").update({ status: "pitched" }).eq("id", data.enquiry_id).in("status", ["new", "in_discussion"]);
    }
    revalidatePath("/admin/proposals");
    revalidatePath(`/admin/proposals/${id}`);
    if (data) revalidatePath(`/admin/clients/${data.client_id}`);
  }, "Proposal updated");
}

/** Copies a proposal into a new draft version (same code, version + 1). */
export async function createProposalVersion(id: string) {
  return runAction(async () => {
    const session = await assertCanEdit();
    const supabase = await createClient();
    const { data: src, error } = await supabase.from("pitch_proposals").select("*, proposal_items(*)").eq("id", id).single();
    dbError(error);
    const { data: latest } = await supabase
      .from("pitch_proposals")
      .select("version")
      .eq("code", src.code)
      .order("version", { ascending: false })
      .limit(1)
      .single();

    const { data: created, error: e2 } = await supabase
      .from("pitch_proposals")
      .insert({
        code: src.code,
        version: (latest?.version ?? src.version) + 1,
        parent_id: src.id,
        client_id: src.client_id,
        enquiry_id: src.enquiry_id,
        title: src.title,
        brief: src.brief,
        notes: src.notes,
        start_date: src.start_date,
        end_date: src.end_date,
        status: "draft",
        created_by: session.userId,
      })
      .select("id")
      .single();
    dbError(e2);

    const items = (src.proposal_items as { hoarding_id: string; monthly_rate: number; note: string; sort_order: number }[]).map((i) => ({
      proposal_id: created!.id,
      hoarding_id: i.hoarding_id,
      monthly_rate: i.monthly_rate,
      note: i.note,
      sort_order: i.sort_order,
    }));
    if (items.length) {
      const { error: e3 } = await supabase.from("proposal_items").insert(items);
      dbError(e3);
    }
    revalidatePath("/admin/proposals");
    return { id: created!.id as string };
  }, "New version created");
}

export async function updateProposalItems(
  id: string,
  input: { title: string; brief: string; notes: string; start_date: string; end_date: string; items: { hoarding_id: string; monthly_rate: number; note: string }[] },
) {
  return runAction(async () => {
    await assertCanEdit();
    const supabase = await createClient();
    const { data: current } = await supabase.from("pitch_proposals").select("client_id, enquiry_id, status").eq("id", id).single();
    if (!current) throw new Error("Proposal not found");
    if (current.status !== "draft") throw new Error("Only draft proposals can be edited. Create a new version instead.");
    const parsed = proposalSchema.safeParse({ ...input, client_id: current.client_id, enquiry_id: current.enquiry_id });
    if (!parsed.success) throw new Error(firstError(parsed.error));
    const { items, title, brief, notes, start_date, end_date } = parsed.data;

    const { error } = await supabase.from("pitch_proposals").update({ title, brief, notes, start_date, end_date }).eq("id", id);
    dbError(error);
    const { error: e2 } = await supabase.from("proposal_items").delete().eq("proposal_id", id);
    dbError(e2);
    const { error: e3 } = await supabase.from("proposal_items").insert(items.map((i, idx) => ({ ...i, proposal_id: id, sort_order: idx })));
    dbError(e3);
    revalidatePath(`/admin/proposals/${id}`);
    return { id };
  }, "Proposal saved");
}

export async function deleteProposal(id: string) {
  return runAction(async () => {
    await assertCanEdit();
    const supabase = await createClient();
    const { data } = await supabase.from("pitch_proposals").select("status").eq("id", id).single();
    if (data?.status !== "draft") throw new Error("Only drafts can be deleted.");
    const { error } = await supabase.from("pitch_proposals").delete().eq("id", id);
    dbError(error);
    revalidatePath("/admin/proposals");
  }, "Draft deleted");
}
