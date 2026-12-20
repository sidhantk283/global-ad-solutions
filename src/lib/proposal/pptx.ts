import "server-only";
import PptxGenJS from "pptxgenjs";
import { BRAND } from "@/lib/brand";
import { formatDate, formatDateRange, formatINR, formatNumber } from "@/lib/format";
import { lightingLabel, locationLabel, siteNotes } from "@/lib/hoarding-view";
import { toDataUri, type ImageAsset } from "./assets";
import type { PreparedProposal } from "./prepare";
import type { StaticMap } from "./static-map";

const NAVY = "0A0A0A";
const GOLD = "FC040C";
const LIGHT = "F7F7F7";
const MUTED = "5A5A5A";
const SERIF = "Arial";
const SANS = "Calibri";

type Slide = ReturnType<PptxGenJS["addSlide"]>;

function addPhoto(slide: Slide, asset: ImageAsset | null, x: number, y: number, w: number, h: number, fallback = "Photo on request") {
  if (!asset) {
    slide.addShape("rect", { x, y, w, h, fill: { color: NAVY } });
    slide.addText(fallback, { x, y, w, h, align: "center", valign: "middle", color: GOLD, fontFace: SERIF, fontSize: 16 });
    return;
  }
  // Pass the native aspect ratio so "cover" crops instead of stretching.
  const ratio = asset.height / asset.width;
  slide.addImage({ data: toDataUri(asset), x, y, w, h: w * ratio, sizing: { type: "cover", w, h } });
}

function addMap(slide: Slide, map: StaticMap | null, x: number, y: number, w: number) {
  if (!map) {
    slide.addShape("rect", { x, y, w, h: w * 0.6, fill: { color: LIGHT } });
    slide.addText("Map location on request", { x, y, w, h: w * 0.6, align: "center", valign: "middle", color: MUTED, fontSize: 11 });
    return;
  }
  const scale = w / map.widthPx;
  const tile = 256 * scale;
  slide.addShape("rect", { x, y, w, h: map.heightPx * scale, fill: { color: LIGHT }, line: { color: "E6E6E6", width: 0.5 } });
  for (const t of map.tiles) {
    if (t.image) slide.addImage({ data: toDataUri(t.image), x: x + t.col * tile, y: y + t.row * tile, w: tile, h: tile });
  }
  const r = 0.14;
  for (const p of map.pins) {
    slide.addText(p.label, {
      shape: "ellipse",
      x: x + p.x * scale - r,
      y: y + p.y * scale - r,
      w: r * 2,
      h: r * 2,
      fill: { color: NAVY },
      line: { color: GOLD, width: 1.5 },
      color: "FFFFFF",
      bold: true,
      fontSize: 9,
      align: "center",
      valign: "middle",
      margin: 0,
    });
  }
  slide.addText("© OpenStreetMap contributors", { x: x + w - 2, y: y + map.heightPx * scale - 0.22, w: 2, h: 0.2, fontSize: 6, color: "555555", align: "right" });
}

function addFooter(slide: Slide, text: string, code: string) {
  slide.addShape("line", { x: 0.5, y: 7.0, w: 12.33, h: 0, line: { color: "E6E6E6", width: 0.5 } });
  slide.addText(text, { x: 0.5, y: 7.03, w: 9, h: 0.3, fontSize: 8, color: MUTED, fontFace: SANS });
  slide.addText(code, { x: 9.5, y: 7.03, w: 3.33, h: 0.3, fontSize: 8, color: MUTED, align: "right", fontFace: SANS });
}

function eyebrow(slide: Slide, text: string, x: number, y: number, w = 8) {
  slide.addText(text.toUpperCase(), { x, y, w, h: 0.3, fontSize: 9, bold: true, color: GOLD, charSpacing: 3, fontFace: SANS });
}

export async function renderProposalPptx(p: PreparedProposal): Promise<Buffer> {
  const { proposal, client, settings, sites, totals } = p;
  const code = `${proposal.code} v${proposal.version}`;

  const pptx = new PptxGenJS();
  pptx.layout = "LAYOUT_WIDE"; // 13.33 × 7.5 in
  pptx.author = settings.company_name;
  pptx.company = settings.company_name;
  pptx.title = `${proposal.title} – ${client.company}`;

  // Cover
  const cover = pptx.addSlide();
  cover.background = { color: NAVY };
  addPhoto(cover, p.coverPhoto, 6.9, 0, 6.43, 7.5, " ");
  cover.addShape("rect", { x: 6.9, y: 0, w: 0.08, h: 7.5, fill: { color: GOLD } });
  if (p.logo) {
    cover.addImage({ data: toDataUri(p.logo), x: 0.7, y: 0.5, w: 2.6, h: (2.6 * p.logo.height) / p.logo.width });
  } else {
    cover.addText(settings.company_name, { x: 0.7, y: 0.6, w: 6, h: 0.5, fontFace: SERIF, fontSize: 20, color: "FFFFFF", bold: true });
  }
  eyebrow(cover, `${BRAND.services} · Goa`, 0.7, 1.45);
  eyebrow(cover, "Campaign proposal", 0.7, 2.6);
  cover.addText(proposal.title, { x: 0.7, y: 2.95, w: 5.9, h: 1.7, fontFace: SERIF, fontSize: 32, bold: true, color: "FFFFFF", valign: "top" });
  cover.addShape("rect", { x: 0.7, y: 4.75, w: 0.7, h: 0.04, fill: { color: GOLD } });
  cover.addText(`Prepared for ${client.company}`, { x: 0.7, y: 4.95, w: 5.9, h: 0.4, fontSize: 16, color: "FFFFFF", fontFace: SANS });
  cover.addText(`Campaign: ${formatDateRange(proposal.start_date, proposal.end_date)} · ${sites.length} site${sites.length === 1 ? "" : "s"}`, {
    x: 0.7, y: 5.4, w: 5.9, h: 0.35, fontSize: 12, color: "E6E6E6", fontFace: SANS,
  });
  cover.addText(`${code} · Issued ${formatDate(proposal.sent_at ?? proposal.created_at)}`, { x: 0.7, y: 6.8, w: 5.9, h: 0.3, fontSize: 9, color: "A3A3A3" });

  // Overview
  const overview = pptx.addSlide();
  eyebrow(overview, "Overview", 0.5, 0.4);
  overview.addText("Your campaign at a glance", { x: 0.5, y: 0.7, w: 5.5, h: 0.6, fontFace: SERIF, fontSize: 26, bold: true, color: NAVY });
  const facts: [string, string][] = [
    ["Client", client.company],
    ["Campaign period", formatDateRange(proposal.start_date, proposal.end_date)],
    ["Duration", `${totals.days} days`],
    ["Sites", String(sites.length)],
    ["Total area", `${formatNumber(sites.reduce((a, x) => a + x.hoarding.area_sqft, 0))} sq.ft`],
    ["Estimated value", formatINR(totals.total)],
  ];
  facts.forEach(([k, v], i) => {
    const x = 0.5 + (i % 2) * 2.75;
    const y = 1.55 + Math.floor(i / 2) * 0.75;
    overview.addText(k.toUpperCase(), { x, y, w: 2.6, h: 0.25, fontSize: 8, color: MUTED, charSpacing: 1 });
    overview.addText(v, { x, y: y + 0.23, w: 2.6, h: 0.35, fontSize: 13, bold: true, color: NAVY });
  });
  const narrative = [proposal.brief && `Brief: ${proposal.brief}`, proposal.notes && `Why these sites: ${proposal.notes}`].filter(Boolean).join("\n\n");
  if (narrative) overview.addText(narrative, { x: 0.5, y: 3.9, w: 5.4, h: 2.9, fontSize: 11, color: NAVY, valign: "top", fontFace: SANS });
  addMap(overview, p.overviewMap, 6.3, 0.5, 6.5);
  overview.addText(
    sites.map((x) => ({ text: `${x.index}. ${x.hoarding.code} – ${x.hoarding.name}, ${locationLabel(x.hoarding)}`, options: { breakLine: true } })),
    { x: 6.3, y: 5.5, w: 6.5, h: 1.4, fontSize: 9, color: NAVY, valign: "top" },
  );
  addFooter(overview, settings.proposal_footer, code);

  // Site slides
  for (const x of sites) {
    const slide = pptx.addSlide();
    eyebrow(slide, `Site ${x.index} of ${sites.length} · ${x.hoarding.code}`, 0.5, 0.35);
    slide.addText(x.hoarding.name, { x: 0.5, y: 0.65, w: 9, h: 0.55, fontFace: SERIF, fontSize: 24, bold: true, color: NAVY });
    slide.addText(x.hoarding.address || locationLabel(x.hoarding), { x: 0.5, y: 1.18, w: 9, h: 0.3, fontSize: 11, color: MUTED });
    slide.addShape("rect", { x: 10.3, y: 0.45, w: 2.53, h: 0.95, fill: { color: NAVY } });
    slide.addText("MONTHLY RENTAL", { x: 10.4, y: 0.52, w: 2.3, h: 0.25, fontSize: 8, color: "E6E6E6" });
    slide.addText(formatINR(x.monthlyRate), { x: 10.4, y: 0.78, w: 2.3, h: 0.45, fontSize: 18, bold: true, color: "FFFFFF" });

    addPhoto(slide, x.photo, 0.5, 1.7, 7.4, 5.1, x.hoarding.code);

    const details: [string, string][] = [
      ["Size (W × H)", `${formatNumber(x.hoarding.width_ft)} × ${formatNumber(x.hoarding.height_ft)} ft`],
      ["Area", `${formatNumber(x.hoarding.area_sqft)} sq.ft`],
      ["Area / district", locationLabel(x.hoarding)],
      ["Road", x.hoarding.road || "—"],
      ["Lighting", lightingLabel(x.hoarding) || "—"],
      [`Campaign (${totals.days} days)`, formatINR(x.amount)],
    ];
    details.forEach(([k, v], i) => {
      const dx = 8.2 + (i % 2) * 2.35;
      const dy = 1.7 + Math.floor(i / 2) * 0.62;
      slide.addText(k.toUpperCase(), { x: dx, y: dy, w: 2.3, h: 0.22, fontSize: 7.5, color: MUTED });
      slide.addText(v, { x: dx, y: dy + 0.2, w: 2.3, h: 0.32, fontSize: v.length > 22 ? 8.5 : 11, bold: true, color: NAVY, fit: "shrink" });
    });
    addMap(slide, x.map, 8.2, 3.65, 4.2);
    const notes = [x.note, ...siteNotes({ ...x.hoarding, landmarks: "" })].filter(Boolean).join("\n");
    if (notes) slide.addText(notes, { x: 8.2, y: 6.5, w: 4.63, h: 0.5, fontSize: 8, italic: true, color: NAVY, valign: "top", fit: "shrink" });
    addFooter(slide, settings.proposal_footer, code);
  }

  // Pricing
  const pricing = pptx.addSlide();
  eyebrow(pricing, "Investment", 0.5, 0.4);
  pricing.addText("Pricing summary", { x: 0.5, y: 0.7, w: 8, h: 0.6, fontFace: SERIF, fontSize: 26, bold: true, color: NAVY });
  const head = ["#", "ID", "Site", "Size", "Rate / month", "GST", "Amount"].map((t) => ({
    text: t,
    options: { bold: true, color: "FFFFFF", fill: { color: NAVY } },
  }));
  const body = sites.map((x) => [
    { text: String(x.index) },
    { text: x.hoarding.code },
    { text: `${x.hoarding.name}, ${locationLabel(x.hoarding)}` },
    { text: `${formatNumber(x.hoarding.width_ft)} × ${formatNumber(x.hoarding.height_ft)} ft` },
    { text: formatINR(x.monthlyRate), options: { align: "right" as const } },
    { text: `${formatNumber(x.gstPercent)}%`, options: { align: "right" as const } },
    { text: formatINR(x.amount), options: { align: "right" as const } },
  ]);
  pricing.addTable([head, ...body], {
    x: 0.5,
    y: 1.5,
    w: 12.33,
    colW: [0.4, 1.0, 5.0, 1.6, 1.6, 0.8, 1.93],
    fontSize: 10,
    color: NAVY,
    border: { type: "solid", color: "ECECEC", pt: 0.5 },
    autoPage: true,
    autoPageRepeatHeader: true,
  });
  const summaryY = Math.min(1.9 + (sites.length + 1) * 0.37, 5.0);
  const rows: [string, string][] = [
    ["Duration", `${totals.days} days (${formatNumber(totals.months)} months)`],
    ["Rental subtotal", formatINR(totals.subtotal)],
    ["GST", formatINR(totals.gst)],
    ["Estimated total", formatINR(totals.total)],
  ];
  rows.forEach(([k, v], i) => {
    const last = i === rows.length - 1;
    pricing.addText(k, { x: 8.3, y: summaryY + i * 0.32, w: 2.2, h: 0.3, fontSize: last ? 12 : 10, bold: last, color: last ? NAVY : MUTED });
    pricing.addText(v, { x: 10.5, y: summaryY + i * 0.32, w: 2.33, h: 0.3, fontSize: last ? 13 : 10, bold: last, color: NAVY, align: "right" });
  });
  pricing.addText(
    `${settings.proposal_terms}\n\nAmounts are pro-rata on a 30-day month. GST charged as applicable. This proposal does not constitute a booking.`,
    { x: 0.5, y: summaryY, w: 7.4, h: 6.85 - summaryY, fontSize: 8.5, color: MUTED, valign: "top", fit: "shrink" },
  );
  addFooter(pricing, settings.proposal_footer, code);

  // Contact
  const contact = pptx.addSlide();
  contact.background = { color: NAVY };
  eyebrow(contact, "Make your brand impossible to miss", 0.8, 1.6);
  if (p.logo) {
    contact.addImage({ data: toDataUri(p.logo), x: 0.8, y: 2.0, w: 4.2, h: (4.2 * p.logo.height) / p.logo.width });
  } else {
    contact.addText(settings.company_name, { x: 0.8, y: 2.0, w: 11, h: 0.8, fontFace: SERIF, fontSize: 36, bold: true, color: "FFFFFF" });
  }
  contact.addShape("rect", { x: 0.8, y: 3.6, w: 0.8, h: 0.05, fill: { color: GOLD } });
  const person = [settings.contact_person, settings.contact_title].filter(Boolean).join(" · ");
  contact.addText([person, settings.phone, settings.email, settings.address].filter(Boolean).join("\n"), {
    x: 0.8, y: 3.85, w: 11, h: 1.8, fontSize: 14, color: "E6E6E6", valign: "top",
  });

  return (await pptx.write({ outputType: "nodebuffer" })) as Buffer;
}
