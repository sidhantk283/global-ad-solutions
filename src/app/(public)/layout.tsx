import { Suspense } from "react";
import { EnquiryCartProvider } from "@/components/public/enquiry-cart";
import { SelectionBar } from "@/components/public/selection-bar";
import { SiteFooter } from "@/components/public/site-footer";
import { SiteHeader } from "@/components/public/site-header";
import { WhatsAppFloat } from "@/components/public/whatsapp-float";
import { SetupNotice } from "@/components/setup-notice";
import { getSettings } from "@/lib/data/settings";
import { isSupabaseConfigured } from "@/lib/env";

export default async function PublicLayout({ children }: { children: React.ReactNode }) {
  if (!isSupabaseConfigured) return <SetupNotice />;
  const settings = await getSettings();

  return (
    <EnquiryCartProvider>
      <Suspense>
        <SiteHeader />
      </Suspense>
      <main>{children}</main>
      <SiteFooter settings={settings} />
      <SelectionBar />
      <WhatsAppFloat number={settings.whatsapp_number} />
    </EnquiryCartProvider>
  );
}
