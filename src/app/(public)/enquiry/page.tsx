import type { Metadata } from "next";
import { EnquiryForm } from "./enquiry-form";
import { listHoardings } from "@/lib/data/hoardings";
import { getSettings } from "@/lib/data/settings";
import { toCartItem } from "@/lib/hoarding-view";

export const metadata: Metadata = {
  title: "Send an Enquiry",
  description: "Request availability and pricing for billboard and hoarding sites across Goa.",
  robots: { index: false },
};

export default async function EnquiryPage() {
  const [settings, hoardings] = await Promise.all([getSettings(), listHoardings()]);
  const current = Object.fromEntries(hoardings.map((h) => [h.id, toCartItem(h, settings)]));
  return (
    <div className="container-page py-12">
      <p className="eyebrow">Enquiry</p>
      <h1 className="mt-2 font-display text-4xl font-semibold">Request your hoardings</h1>
      <p className="mt-2 max-w-2xl text-navy-500">
        Share your campaign details and our team will confirm availability and send a tailored proposal. Submitting an enquiry
        does not confirm a booking.
      </p>
      <div className="mt-10">
        <EnquiryForm whatsappNumber={settings.whatsapp_number} gstPercent={settings.default_gst_percent} current={current} />
      </div>
    </div>
  );
}
