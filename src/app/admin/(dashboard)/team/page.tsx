import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui/misc";
import { requireStaff } from "@/lib/auth";
import { formatDate } from "@/lib/format";
import { createClient } from "@/lib/supabase/server";
import type { Profile } from "@/lib/types";
import { RoleSelect } from "./role-select";

export const metadata = { title: "Team" };

export default async function TeamPage() {
  const session = await requireStaff();
  if (!session.isAdmin) redirect("/admin");
  const supabase = await createClient();
  const { data } = await supabase.from("profiles").select("*").order("created_at");
  const profiles = (data ?? []) as Profile[];

  return (
    <>
      <PageHeader
        title="Team & access"
        description="Invite staff from Supabase → Authentication → Users, then grant a role here. Users without a role cannot open the console."
      />
      <div className="card overflow-x-auto">
        <table className="table-base">
          <thead><tr><th>User</th><th>Joined</th><th>Role</th></tr></thead>
          <tbody>
            {profiles.map((p) => (
              <tr key={p.id}>
                <td><p className="font-semibold">{p.full_name || p.email}</p><p className="text-xs text-navy-400">{p.email}</p></td>
                <td className="text-navy-500">{formatDate(p.created_at)}</td>
                <td><RoleSelect userId={p.id} role={p.role} self={p.id === session.userId} /></td>
              </tr>
            ))}
          </tbody>
        </table>
      </div>
      <div className="mt-6 grid gap-4 text-sm text-navy-600 sm:grid-cols-3">
        <div className="card p-4"><b>Admin</b> — everything, including settings, roles and deleting hoardings.</div>
        <div className="card p-4"><b>Sales</b> — manage hoardings, clients, enquiries, pitches and bookings.</div>
        <div className="card p-4"><b>Viewer</b> — read-only access to the console and exports.</div>
      </div>
    </>
  );
}
