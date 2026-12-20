import type { Metadata } from "next";
import { EnquiryForm } from "./enquiry-form";
import { listHoardings } from "@/lib/data/hoardings";
import { getSettings } from "@/lib/data/settings";
import { listShelters } from "@/lib/data/shelters";
import { toCartItem } from "@/lib/hoarding-view";
import { shelterCartItems } from "@/lib/shelters";

export const metadata: Metadata = {
  title: "Send an Enquiry",
  description: "Request availability and pricing for hoardings and bus shelter advertising across Goa.",
  robots: { index: false },
};

export default async function EnquiryPage() {
  const [settings, hoardings, shelters] = await Promise.all([
    getSettings(),
    listHoardings(),
    listShelters().catch((err) => {
      console.error("enquiry: could not load bus shelters", err);
      return [];
    }),
  ]);
  const current = Object.fromEntries([
    ...hoardings.map((h) => [h.id, toCartItem(h, settings)] as const),
    ...shelters.flatMap(shelterCartItems).map((i) => [i.id, i] as const),
  ]);
  return (
    <div className="container-page py-12">
      <p className="eyebrow">Enquiry</p>
      <h1 className="mt-2 font-display text-4xl font-semibold">Request your advertising spaces</h1>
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
