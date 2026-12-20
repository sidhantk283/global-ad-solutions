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
  async "bus-shelters"(supabase) {
    const { data } = await supabase
      .from("bus_shelters")
      .select("*, shelter_panels(face, label, width_ft, height_ft, area_sqft, backlit, monthly_price, installation_charge, printing_charge, sold_individually, status, sort_order, archived_at)")
      .order("code");
    const headers = ["Shelter ID", "Previous IDs", "Bus stop", "District", "Village / area", "Road", "Address", "Latitude", "Longitude", "Route info", "Traffic direction", "Lighting", "Lighting timings", "Shelter status", "Panel", "Panel label", "Width ft", "Height ft", "Area sq.ft", "Backlit", "Monthly price", "Installation", "Printing", "Sold individually", "Panel status", "Permission", "Permission no.", "Permission expiry", "Permission verified", "Published", "Archived", "Google Maps"];
    type PanelRow = { face: string; label: string; width_ft: number; height_ft: number; area_sqft: number; backlit: boolean; monthly_price: number; installation_charge: number | null; printing_charge: number | null; sold_individually: boolean; status: string; sort_order: number; archived_at: string | null };
    const rows = (data ?? []).flatMap((s) => {
      const shelter = [s.code, (s.previous_codes ?? []).join("; "), s.name, s.district, s.area, s.road, s.address, s.lat, s.lng, s.route_info, s.facing, s.illumination, s.lighting_timings, s.status];
      const tail = [s.permission_status, s.permission_number, s.permission_expiry, s.permission_verified_at ? "yes" : "no", s.is_published, s.archived_at ? "yes" : "no", s.maps_url];
      const panels = ((s.shelter_panels ?? []) as PanelRow[]).filter((p) => !p.archived_at).sort((a, b) => a.sort_order - b.sort_order);
      if (!panels.length) return [[...shelter, ...Array(11).fill(null), ...tail]];
      return panels.map((p) => [...shelter, p.face, p.label, p.width_ft, p.height_ft, p.area_sqft, p.backlit, p.monthly_price, p.installation_charge, p.printing_charge, p.sold_individually, p.status, ...tail]);
    });
    return { headers, rows };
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
      .select("*, enquiry_hoardings(monthly_rate, hoardings(code)), enquiry_shelter_items(label, monthly_rate, one_time_charges, bus_shelters(code))")
      .order("created_at", { ascending: false });
    return {
      headers: ["Enquiry ID", "Received", "Status", "Company", "Contact", "Phone", "Email", "Start", "End", "Budget", "Hoardings", "Bus shelter spaces", "Hoardings monthly", "Bus shelters monthly", "Monthly total", "Bus shelter one-time charges", "Requirements", "Internal notes"],
      rows: (data ?? []).map((e) => {
        const items = (e.enquiry_hoardings ?? []) as { monthly_rate: number; hoardings: { code: string } | null }[];
        const shelterItems = (e.enquiry_shelter_items ?? []) as { label: string; monthly_rate: number; one_time_charges: number | null; bus_shelters: { code: string } | null }[];
        const hoardingsMonthly = items.reduce((s, i) => s + Number(i.monthly_rate), 0);
        const sheltersMonthly = shelterItems.reduce((s, i) => s + Number(i.monthly_rate), 0);
        return [
          e.code, e.created_at, e.status, e.company, e.contact_name, e.phone, e.email, e.start_date, e.end_date, e.budget,
          items.map((i) => i.hoardings?.code).join("; "),
          shelterItems.map((i) => `${i.bus_shelters?.code ?? ""} ${i.label}`.trim()).join("; "),
          hoardingsMonthly, sheltersMonthly, hoardingsMonthly + sheltersMonthly,
          shelterItems.reduce((s, i) => s + Number(i.one_time_charges ?? 0), 0),
          e.requirements, e.admin_notes,
        ];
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
