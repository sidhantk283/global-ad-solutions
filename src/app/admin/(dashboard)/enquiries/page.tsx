import Link from "next/link";
import { Download } from "lucide-react";
import { clsx } from "clsx";
import { EnquiryStatusBadge } from "@/components/ui/badges";
import { DownloadLink } from "@/components/ui/download-link";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { requireStaff } from "@/lib/auth";
import { formatDate, formatDateRange, formatINR } from "@/lib/format";
import { ENQUIRY_STATUS_META } from "@/lib/status";
import { createClient } from "@/lib/supabase/server";
import { ENQUIRY_STATUSES, type Enquiry, type EnquiryStatus } from "@/lib/types";

export const metadata = { title: "Enquiries" };

export default async function EnquiriesPage({ searchParams }: PageProps<"/admin/enquiries">) {
  await requireStaff();
  const sp = await searchParams;
  const status = ENQUIRY_STATUSES.includes(sp.status as EnquiryStatus) ? (sp.status as EnquiryStatus) : null;

  const supabase = await createClient();
  let query = supabase.from("enquiries").select("*, enquiry_hoardings(count), enquiry_shelter_items(count)").order("created_at", { ascending: false }).limit(300);
  if (status) query = query.eq("status", status);
  const { data } = await query;
  const enquiries = (data ?? []) as (Enquiry & { enquiry_hoardings: { count: number }[]; enquiry_shelter_items: { count: number }[] })[];

  const tabs: { key: EnquiryStatus | null; label: string }[] = [{ key: null, label: "All" }, ...ENQUIRY_STATUSES.map((s) => ({ key: s, label: ENQUIRY_STATUS_META[s].label }))];

  return (
    <>
      <PageHeader
        title="Enquiries"
        description="Website and WhatsApp enquiries. Enquiries never book a hoarding automatically."
        actions={<DownloadLink href="/api/admin/export/enquiries" variant="outline"><Download className="size-4" /> Export</DownloadLink>}
      />
      <div className="mb-6 flex flex-wrap gap-1 rounded-xl border border-navy-100 bg-white p-1">
        {tabs.map((t) => (
          <Link
            key={t.label}
            href={t.key ? `/admin/enquiries?status=${t.key}` : "/admin/enquiries"}
            className={clsx("rounded-lg px-3 py-1.5 text-sm font-medium", status === t.key ? "bg-navy-900 text-white" : "text-navy-600 hover:bg-navy-50")}
          >
            {t.label}
          </Link>
        ))}
      </div>
      {enquiries.length === 0 ? (
        <EmptyState title="No enquiries here" description="New website enquiries will appear in this inbox." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="table-base">
            <thead><tr><th>Enquiry</th><th>Company</th><th>Contact</th><th>Campaign</th><th className="text-right">Budget</th><th className="text-center">Sites</th><th>Status</th></tr></thead>
            <tbody>
              {enquiries.map((e) => (
                <tr key={e.id} className={clsx("hover:bg-navy-50/40", e.status === "new" && "bg-gold-50/40")}>
                  <td><Link href={`/admin/enquiries/${e.id}`} className="font-semibold hover:underline">{e.code}</Link><p className="text-xs text-navy-400">{formatDate(e.created_at)}</p></td>
                  <td className="font-medium">{e.company}</td>
                  <td className="text-navy-600">{e.contact_name}<br /><span className="text-xs text-navy-400">{e.phone}</span></td>
                  <td className="whitespace-nowrap text-navy-600">{formatDateRange(e.start_date, e.end_date)}</td>
                  <td className="text-right">{e.budget ? formatINR(Number(e.budget)) : "—"}</td>
                  <td className="text-center">{(e.enquiry_hoardings[0]?.count ?? 0) + (e.enquiry_shelter_items?.[0]?.count ?? 0)}</td>
                  <td><EnquiryStatusBadge status={e.status} /></td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
