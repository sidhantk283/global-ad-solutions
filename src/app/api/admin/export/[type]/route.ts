import { NextResponse } from "next/server";
import { getStaffSession } from "@/lib/auth";
import { toCsv } from "@/lib/csv";
import { attachmentDisposition } from "@/lib/download";
import { todayISO } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";

type Exporter = (supabase: Awaited<ReturnType<typeof createClient>>) => Promise<{ headers: string[]; rows: (string | number | boolean | null)[][] }>;

const EXPORTERS: Record<string, Exporter> = {
  async hoardings(supabase) {
    const { data } = await supabase.from("hoardings").select("*").order("code");
    return {
      headers: ["ID", "Previous IDs", "Name", "City", "District", "Village / area", "Road", "Address", "Latitude", "Longitude", "Width ft", "Height ft", "Area sq.ft", "Illumination", "Lighting timings", "Traffic direction", "Monthly price", "GST %", "Discount %", "Campaign price", "Other charges", "Other charges note", "Status", "Permission", "Permission no.", "Permission expiry", "Permission verified", "Published", "Featured", "Archived", "Google Maps", "Additional notes"],
      rows: (data ?? []).map((h) => [h.code, (h.previous_codes ?? []).join("; "), h.name, h.city, h.district, h.area, h.road, h.address, h.lat, h.lng, h.width_ft, h.height_ft, h.area_sqft, h.illumination, h.lighting_timings, h.facing, h.monthly_price, h.gst_percent, h.discount_percent, h.campaign_price, h.other_charges, h.other_charges_note, h.status, h.permission_status, h.permission_number, h.permission_expiry, h.permission_verified_at ? "yes" : "no", h.is_published, h.is_featured, h.archived_at ? "yes" : "no", h.maps_url, h.additional_notes]),
    };
  },
  async clients(supabase) {
    const { data } = await supabase.from("clients").select("*").order("company");
    return {
      headers: ["Company", "Brand", "Contact", "Phone", "Email", "GSTIN", "Address", "Tags", "Notes", "Archived", "Created"],
      rows: (data ?? []).map((c) => [c.company, c.brand, c.contact_name, c.phone, c.email, c.gstin, c.address, (c.tags ?? []).join("; "), c.notes, c.archived_at ? "yes" : "no", c.created_at]),
    };
  },
  async enquiries(supabase) {
    const { data } = await supabase
      .from("enquiries")
      .select("*, enquiry_hoardings(monthly_rate, hoardings(code))")
      .order("created_at", { ascending: false });
    return {
      headers: ["Enquiry ID", "Received", "Status", "Company", "Contact", "Phone", "Email", "Start", "End", "Budget", "Hoardings", "Monthly total", "Requirements", "Internal notes"],
      rows: (data ?? []).map((e) => {
        const items = (e.enquiry_hoardings ?? []) as { monthly_rate: number; hoardings: { code: string } | null }[];
        return [e.code, e.created_at, e.status, e.company, e.contact_name, e.phone, e.email, e.start_date, e.end_date, e.budget, items.map((i) => i.hoardings?.code).join("; "), items.reduce((s, i) => s + Number(i.monthly_rate), 0), e.requirements, e.admin_notes];
      }),
    };
  },
  async bookings(supabase) {
    const { data } = await supabase
      .from("booking_hoardings")
      .select("start_date, end_date, monthly_rate, is_active, hoardings(code, name), bookings(code, status, total_amount, created_at, clients(company))")
      .order("start_date", { ascending: false });
    return {
      headers: ["Booking ID", "Status", "Client", "Hoarding", "Hoarding name", "Start", "End", "Monthly rate", "Active", "Booking total", "Created"],
      rows: (data ?? []).map((r) => {
        const b = r.bookings as unknown as { code: string; status: string; total_amount: number; created_at: string; clients: { company: string } | null } | null;
        const h = r.hoardings as unknown as { code: string; name: string } | null;
        return [b?.code ?? "", b?.status ?? "", b?.clients?.company ?? "", h?.code ?? "", h?.name ?? "", r.start_date, r.end_date, r.monthly_rate, r.is_active, b?.total_amount ?? null, b?.created_at ?? ""];
      }),
    };
  },
};

export async function GET(_req: Request, ctx: RouteContext<"/api/admin/export/[type]">) {
  const { type } = await ctx.params;
  const exporter = EXPORTERS[type];
  if (!exporter) return NextResponse.json({ error: "Unknown export" }, { status: 404 });

  const session = await getStaffSession();
  if (!session) return NextResponse.json({ error: "Unauthorised" }, { status: 401 });

  try {
    const supabase = await createClient();
    const { headers, rows } = await exporter(supabase);
    return new NextResponse(toCsv(headers, rows), {
      headers: {
        "Content-Type": "text/csv; charset=utf-8",
        "Content-Disposition": attachmentDisposition(`goanads-${type}-${todayISO()}.csv`),
        "Cache-Control": "private, no-store",
        "X-Content-Type-Options": "nosniff",
      },
    });
  } catch (err) {
    console.error(`csv export ${type} failed`, err);
    return NextResponse.json({ error: "Could not export the data. Please try again." }, { status: 500 });
  }
}
