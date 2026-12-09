import { redirect } from "next/navigation";
import { PageHeader } from "@/components/ui/misc";
import { requireStaff } from "@/lib/auth";
import { getSettings } from "@/lib/data/settings";
import { SettingsForm } from "./settings-form";

export const metadata = { title: "Settings" };

export default async function SettingsPage() {
  const session = await requireStaff();
  if (!session.isAdmin) redirect("/admin");
  const settings = await getSettings();
  return (
    <>
      <PageHeader title="Settings" description="Contact details, WhatsApp number, pricing defaults and proposal template." />
      <SettingsForm settings={settings} />
    </>
  );
}
