import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui/misc";
import { requireStaff } from "@/lib/auth";
import { ClientForm } from "../client-form";

export const metadata = { title: "New client" };

export default async function NewClientPage() {
  const session = await requireStaff();
  if (!session.canEdit) redirect("/admin/clients");
  return (
    <>
      <PageHeader title="New client" />
      <ClientForm />
    </>
  );
}
