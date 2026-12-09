import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui/misc";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { loadBuilderData } from "../builder-data";
import { ProposalBuilder } from "../proposal-builder";

export const metadata = { title: "New pitch pack" };

const isUuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);

export default async function NewProposalPage({ searchParams }: PageProps<"/admin/proposals/new">) {
  const session = await requireStaff();
  if (!session.canEdit) redirect("/admin/proposals");
  const sp = await searchParams;
  const data = await loadBuilderData();

  const initial = {
    client_id: isUuid(sp.client) ? sp.client : "",
    enquiry_id: isUuid(sp.enquiry) ? sp.enquiry : null,
    title: "",
    brief: "",
    notes: "",
    start_date: "",
    end_date: "",
    items: [] as { hoarding_id: string; monthly_rate: number; note: string }[],
  };

  if (initial.enquiry_id) {
    const supabase = await createClient();
    const { data: enquiry } = await supabase
      .from("enquiries")
      .select("company, start_date, end_date, requirements, client_id, enquiry_hoardings(hoarding_id, monthly_rate)")
      .eq("id", initial.enquiry_id)
      .single();
    if (enquiry) {
      initial.client_id ||= enquiry.client_id ?? "";
      initial.title = `Outdoor campaign proposal for ${enquiry.company}`;
      initial.brief = enquiry.requirements ?? "";
      initial.start_date = enquiry.start_date ?? "";
      initial.end_date = enquiry.end_date ?? "";
      initial.items = enquiry.enquiry_hoardings.map((e) => ({ hoarding_id: e.hoarding_id, monthly_rate: Number(e.monthly_rate), note: "" }));
    }
  } else if (initial.client_id) {
    const company = data.clients.find((c) => c.id === initial.client_id)?.company;
    if (company) initial.title = `Outdoor campaign proposal for ${company}`;
  }

  return (
    <>
      <PageHeader title="New pitch pack" description="Pick a client and dates, then select hoardings that are free for that window." />
      <ProposalBuilder {...data} initial={initial} />
    </>
  );
}
