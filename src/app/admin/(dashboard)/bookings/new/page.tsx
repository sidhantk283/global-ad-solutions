import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui/misc";
import { requireStaff } from "@/lib/auth";
import { listActiveWindows } from "@/lib/data/availability";
import { listHoardings } from "@/lib/data/hoardings";
import { getSettings } from "@/lib/data/settings";
import { effectiveMonthlyRate } from "@/lib/pricing";
import { createClient } from "@/lib/supabase/server";
import { BookingForm } from "../booking-form";

export const metadata = { title: "New booking" };

const isUuid = (v: unknown): v is string => typeof v === "string" && /^[0-9a-f-]{36}$/i.test(v);

export default async function NewBookingPage({ searchParams }: PageProps<"/admin/bookings/new">) {
  const session = await requireStaff();
  if (!session.canEdit) redirect("/admin/bookings");
  const sp = await searchParams;
  const supabase = await createClient();

  const [settings, hoardings, windows, { data: clients }] = await Promise.all([
    getSettings(),
    listHoardings({ sort: "location" }, { includeUnpublished: true }),
    listActiveWindows(),
    supabase.from("clients").select("id, company").is("archived_at", null).order("company"),
  ]);

  let rows: { hoarding_id: string; start_date: string; end_date: string; monthly_rate: string }[] = [];
  let clientId = isUuid(sp.client) ? sp.client : "";
  const enquiryId = isUuid(sp.enquiry) ? sp.enquiry : null;
  const proposalId = isUuid(sp.proposal) ? sp.proposal : null;

  if (proposalId) {
    const { data } = await supabase.from("pitch_proposals").select("client_id, start_date, end_date, proposal_items(hoarding_id, monthly_rate)").eq("id", proposalId).single();
    if (data) {
      clientId = data.client_id;
      rows = data.proposal_items.map((i) => ({ hoarding_id: i.hoarding_id, start_date: data.start_date, end_date: data.end_date, monthly_rate: String(i.monthly_rate) }));
    }
  } else if (enquiryId) {
    const { data } = await supabase.from("enquiries").select("client_id, start_date, end_date, enquiry_hoardings(hoarding_id, monthly_rate)").eq("id", enquiryId).single();
    if (data) {
      clientId = clientId || data.client_id || "";
      rows = data.enquiry_hoardings.map((i) => ({ hoarding_id: i.hoarding_id, start_date: data.start_date ?? "", end_date: data.end_date ?? "", monthly_rate: String(i.monthly_rate) }));
    }
  }

  return (
    <>
      <PageHeader title="Confirm booking" description="Confirmed bookings block these dates and update availability automatically." />
      <BookingForm
        clients={clients ?? []}
        hoardings={hoardings.map((h) => ({ id: h.id, code: h.code, name: h.name, rate: effectiveMonthlyRate(h, settings), status: h.status }))}
        windows={windows}
        initial={{ client_id: clientId, enquiry_id: enquiryId, proposal_id: proposalId, rows }}
      />
    </>
  );
}
