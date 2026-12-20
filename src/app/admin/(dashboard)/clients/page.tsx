import Link from "next/link";
import { Download, Plus } from "lucide-react";
import { Tag } from "@/components/ui/badges";
import { ButtonLink, buttonClass } from "@/components/ui/button";
import { DownloadLink } from "@/components/ui/download-link";
import { EmptyState, PageHeader } from "@/components/ui/misc";
import { requireStaff } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import { CLIENT_TAGS, type Client, type ClientTag } from "@/lib/types";

export const metadata = { title: "Clients" };

export default async function ClientsPage({ searchParams }: PageProps<"/admin/clients">) {
  const session = await requireStaff();
  const sp = await searchParams;
  const q = typeof sp.q === "string" ? sp.q.trim() : "";
  const tag = typeof sp.tag === "string" && CLIENT_TAGS.includes(sp.tag as ClientTag) ? (sp.tag as ClientTag) : "";
  const archived = sp.archived === "1";

  const supabase = await createClient();
  let query = supabase
    .from("clients")
    .select("*, enquiries(count), pitch_proposals(count), bookings(count)")
    .order("company");
  query = archived ? query.not("archived_at", "is", null) : query.is("archived_at", null);
  if (tag) query = query.contains("tags", [tag]);
  if (q) {
    const term = q.replace(/[%,()]/g, " ");
    query = query.or(["company", "brand", "contact_name", "email", "phone"].map((c) => `${c}.ilike.%${term}%`).join(","));
  }
  const { data } = await query;
  const clients = (data ?? []) as (Client & {
    enquiries: { count: number }[];
    pitch_proposals: { count: number }[];
    bookings: { count: number }[];
  })[];

  return (
    <>
      <PageHeader
        title="Clients"
        description="Every advertiser, agency and prospect with their enquiries, pitches and bookings."
        actions={
          <>
            <DownloadLink href="/api/admin/export/clients" variant="outline"><Download className="size-4" /> Export</DownloadLink>
            {session.canEdit ? <ButtonLink href="/admin/clients/new" variant="gold"><Plus className="size-4" /> New client</ButtonLink> : null}
          </>
        }
      />
      <form className="card mb-6 grid gap-3 p-4 sm:grid-cols-5">
        <input name="q" defaultValue={q} placeholder="Search company, contact, phone…" className="input sm:col-span-2" />
        <select name="tag" defaultValue={tag} className="input">
          <option value="">All tags</option>
          {CLIENT_TAGS.map((t) => <option key={t} value={t} className="capitalize">{t}</option>)}
        </select>
        <select name="archived" defaultValue={archived ? "1" : ""} className="input">
          <option value="">Active clients</option>
          <option value="1">Archived</option>
        </select>
        <button className={buttonClass("primary")}>Filter</button>
      </form>

      {clients.length === 0 ? (
        <EmptyState title="No clients found" description="Create clients directly or convert them from website enquiries." />
      ) : (
        <div className="card overflow-x-auto">
          <table className="table-base">
            <thead><tr><th>Company</th><th>Contact</th><th>Tags</th><th className="text-center">Enquiries</th><th className="text-center">Pitches</th><th className="text-center">Bookings</th><th>Since</th></tr></thead>
            <tbody>
              {clients.map((c) => (
                <tr key={c.id} className="hover:bg-navy-50/40">
                  <td>
                    <Link href={`/admin/clients/${c.id}`} className="font-semibold hover:underline">{c.company}</Link>
                    {c.brand ? <p className="text-xs text-navy-400">{c.brand}</p> : null}
                  </td>
                  <td className="text-navy-600">{c.contact_name}<br /><span className="text-xs text-navy-400">{c.phone || c.email}</span></td>
                  <td><div className="flex flex-wrap gap-1">{c.tags.map((t) => <Tag key={t}>{t}</Tag>)}</div></td>
                  <td className="text-center">{c.enquiries[0]?.count ?? 0}</td>
                  <td className="text-center">{c.pitch_proposals[0]?.count ?? 0}</td>
                  <td className="text-center">{c.bookings[0]?.count ?? 0}</td>
                  <td className="text-navy-500">{formatDate(c.created_at)}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      )}
    </>
  );
}
