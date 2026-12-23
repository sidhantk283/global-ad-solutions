import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui/misc";
import { requireStaff } from "@/lib/auth";
import { ShelterForm } from "../shelter-form";

export const metadata = { title: "Add bus shelter" };

export default async function NewShelterPage() {
  const session = await requireStaff();
  if (!session.canEdit) redirect("/admin/bus-shelters");
  return (
    <>
      <PageHeader title="Add bus shelter" description="Set the front, side and back display sizes and one total package price. Photos can be added after the shelter is created." />
      <ShelterForm />
    </>
  );
}
