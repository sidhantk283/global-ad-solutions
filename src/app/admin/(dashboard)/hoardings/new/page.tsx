import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui/misc";
import { requireStaff } from "@/lib/auth";
import { getFilterOptions } from "@/lib/data/hoardings";
import { getSettings } from "@/lib/data/settings";
import { HoardingForm } from "../hoarding-form";

export const metadata = { title: "Add hoarding" };

export default async function NewHoardingPage() {
  const session = await requireStaff();
  if (!session.canEdit) redirect("/admin/hoardings");
  const [options, settings] = await Promise.all([getFilterOptions(), getSettings()]);
  return (
    <>
      <PageHeader title="Add hoarding" description="Photos can be uploaded after the hoarding is created." />
      <HoardingForm districts={options.districts} roads={options.roads} defaultGst={settings.default_gst_percent} />
    </>
  );
}
