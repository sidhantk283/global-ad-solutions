import "server-only";
import { getSettings } from "@/lib/data/settings";
import { normaliseHoarding } from "@/lib/data/hoardings";
import { gstPercent, estimateCampaign } from "@/lib/pricing";
import { createClient } from "@/lib/supabase/server";
import type { AppSettings, Client, HoardingWithPhotos, Proposal } from "@/lib/types";

export interface ProposalSite {
  index: number;
  hoarding: HoardingWithPhotos;
  monthlyRate: number;
  gstPercent: number;
  amount: number;
  note: string;
}

export interface ProposalBundle {
  proposal: Proposal;
  client: Client;
  settings: AppSettings;
  sites: ProposalSite[];
  totals: { days: number; months: number; subtotal: number; gst: number; total: number };
}

export async function loadProposalBundle(id: string): Promise<ProposalBundle | null> {
  const supabase = await createClient();
  const { data } = await supabase
    .from("pitch_proposals")
    .select("*, clients(*), proposal_items(*, hoardings(*, hoarding_photos(*)))")
    .eq("id", id)
    .maybeSingle();
  if (!data) return null;

  const settings = await getSettings();
  const { clients, proposal_items, ...proposal } = data as Proposal & {
    clients: Client;
    proposal_items: { hoarding_id: string; monthly_rate: number; note: string; sort_order: number; hoardings: HoardingWithPhotos }[];
  };

  const items = [...proposal_items].sort((a, b) => a.sort_order - b.sort_order);
  const estimate = estimateCampaign(
    items.map((i) => ({ monthlyRate: Number(i.monthly_rate), gstPercent: gstPercent(i.hoardings, settings) })),
    proposal.start_date,
    proposal.end_date,
  );

  const sites: ProposalSite[] = items.map((i, idx) => ({
    index: idx + 1,
    hoarding: normaliseHoarding(i.hoardings),
    monthlyRate: Number(i.monthly_rate),
    gstPercent: gstPercent(i.hoardings, settings),
    amount: estimate.amounts[idx],
    note: i.note,
  }));

  return {
    proposal,
    client: clients,
    settings,
    sites,
    totals: { days: estimate.days, months: estimate.months, subtotal: estimate.subtotal, gst: estimate.gst, total: estimate.total },
  };
}
