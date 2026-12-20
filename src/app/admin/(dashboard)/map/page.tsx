import { PageHeader } from "@/components/ui/misc";
import { requireStaff } from "@/lib/auth";
import { createClient } from "@/lib/supabase/server";
import { AdminMap, type AdminMapRow } from "./admin-map";

export const metadata = { title: "Inventory map" };

export default async function AdminMapPage() {
  const session = await requireStaff();
  const supabase = await createClient();
  const { data } = await supabase
    .from("hoardings")
    .select("id, code, name, district, road, lat, lng, status, monthly_price")
    .is("archived_at", null)
    .order("code");

  const rows: AdminMapRow[] = (data ?? []).map((r) => ({
    ...r,
    lat: r.lat == null ? null : Number(r.lat),
    lng: r.lng == null ? null : Number(r.lng),
    monthly_price: Number(r.monthly_price),
  }));

  return (
    <>
      <PageHeader title="Inventory map" description="Live availability across all sites. Click a pin to change its status." />
      <AdminMap rows={rows} canEdit={session.canEdit} />
    </>
  );
}
