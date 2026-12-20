/**
 * Renders a sample proposal PDF + PPTX from mock data (no Supabase needed).
 * Usage: npm run sample:proposal  → writes to ./tmp/
 * Network is used for map tiles and sample photos; failures fall back to placeholders.
 */
import { mkdirSync, writeFileSync } from "node:fs";
import { prepareProposal } from "@/lib/proposal/prepare";
import { renderProposalPdf } from "@/lib/proposal/pdf";
import { renderProposalPptx } from "@/lib/proposal/pptx";
import type { ProposalBundle } from "@/lib/proposal/data";
import { DEFAULT_SETTINGS } from "@/lib/data/settings";
import type { HoardingWithPhotos } from "@/lib/types";

function hoarding(i: number, name: string, area: string, lat: number, lng: number, price: number): HoardingWithPhotos {
  const id = `00000000-0000-0000-0000-00000000000${i}`;
  return {
    id,
    code: `GAS-${i < 3 ? "NG" : "SG"}-00${i}`,
    name,
    description: "",
    city: "Goa",
    district: i < 3 ? "North Goa" : "South Goa",
    area,
    road: "NH-66",
    address: `${area}, Goa`,
    landmarks: "Near main junction",
    visibility_notes: "Visible from 250m for traffic heading into the city.",
    lat,
    lng,
    maps_url: null,
    width_ft: 40,
    height_ft: 20,
    area_sqft: 800,
    illumination: "Front-lit",
    lighting_timings: i === 1 ? "6:30 pm – 11:00 pm" : "",
    facing: i === 1 ? "Traffic towards Panjim" : "",
    monthly_price: price,
    gst_percent: null,
    discount_percent: null,
    campaign_price: null,
    other_charges: i === 1 ? 12000 : null,
    other_charges_note: i === 1 ? "flex printing and mounting" : "",
    additional_notes: "",
    permission_status: "approved",
    permission_number: `CCP/2026/${i}`,
    permission_expiry: "2027-12-31",
    permission_verified_at: null,
    permission_verified_by: null,
    status: "available",
    is_featured: false,
    is_published: true,
    archived_at: null,
    previous_codes: [],
    created_at: "",
    updated_at: "",
    hoarding_photos: [
      { id: `p${i}`, hoarding_id: id, storage_path: "", url: `https://picsum.photos/seed/gas${i}/1200/800.jpg`, caption: "", sort_order: 0, kind: "day" },
      { id: `n${i}`, hoarding_id: id, storage_path: "", url: `https://picsum.photos/seed/gasnight${i}/1200/400.jpg`, caption: "", sort_order: 1, kind: "night" },
    ],
  };
}

const sites = [
  hoarding(1, "Patto Bridge Gantry", "Panjim", 15.4955, 73.8338, 55000),
  hoarding(2, "Porvorim Highway", "Porvorim", 15.5323, 73.8237, 42000),
  hoarding(3, "Margao Station Road", "Margao", 15.2733, 73.9583, 38000),
];

const bundle: ProposalBundle = {
  proposal: {
    id: "x",
    code: "PRP-2026-00042",
    version: 2,
    parent_id: null,
    client_id: "c",
    enquiry_id: null,
    title: "Monsoon Launch – Goa Highways",
    brief: "Launch awareness for a new beverage across high-traffic corridors.",
    notes: "Sites cover both entry points to Panjim and the Margao rail catchment.",
    start_date: "2027-01-01",
    end_date: "2027-03-31",
    status: "draft",
    sent_at: null,
    created_at: new Date().toISOString(),
  },
  client: {
    id: "c", company: "Acme Beverages Pvt Ltd", brand: "Fizz", contact_name: "Ravi Naik", phone: "9876543210", email: "ravi@acme.in",
    gstin: "", address: "", notes: "", tags: [], extra_contacts: [], archived_at: null, created_at: "", updated_at: "",
  },
  settings: {
    ...DEFAULT_SETTINGS,
    proposal_terms: "Prices are per month and exclusive of GST. Printing and mounting charged separately. Subject to availability at the time of booking.",
  },
  sites: sites.map((h, i) => ({ index: i + 1, hoarding: h, monthlyRate: h.monthly_price, gstPercent: 18, amount: h.monthly_price * 3, note: i === 0 ? "Highest daily traffic in Panjim." : "" })),
  totals: { days: 90, months: 3, subtotal: 405000, gst: 72900, total: 477900 },
};

async function main() {
  const prepared = await prepareProposal(bundle);
  console.log("photos:", prepared.sites.map((s) => Boolean(s.photo)), "tiles:", prepared.overviewMap?.tiles.filter((t) => t.image).length);
  mkdirSync("tmp", { recursive: true });
  writeFileSync("tmp/sample-proposal.pdf", await renderProposalPdf(prepared));
  writeFileSync("tmp/sample-proposal.pptx", await renderProposalPptx(prepared));
  console.log("Wrote tmp/sample-proposal.pdf and tmp/sample-proposal.pptx");
}

main().catch((err) => {
  console.error(err);
  process.exit(1);
});
