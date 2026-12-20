import { BRAND } from "@/lib/brand";
import { formatDateRange, formatINR, formatNumber, formatSize } from "@/lib/format";

export interface WhatsAppSite {
  code: string;
  name: string;
  format?: string;
  location: string;
  width_ft: number;
  height_ft: number;
  area_sqft?: number;
  monthlyRate: number;
}

export function whatsappLink(number: string, text: string) {
  const digits = number.replace(/\D/g, "");
  const base = digits ? `https://wa.me/${digits}` : "https://wa.me/";
  return `${base}?text=${encodeURIComponent(text)}`;
}

export function buildEnquiryMessage(opts: {
  clientName?: string;
  company?: string;
  enquiryCode?: string;
  sites: WhatsAppSite[];
  startDate?: string | null;
  endDate?: string | null;
}) {
  const lines = [`Hello ${BRAND.name}, I'd like to enquire about these advertising spaces:`];
  if (opts.enquiryCode) lines.push(`Enquiry ID: ${opts.enquiryCode}`);
  if (opts.clientName) lines.push(`Name: ${opts.clientName}`);
  if (opts.company) lines.push(`Company: ${opts.company}`);
  if (opts.startDate || opts.endDate) lines.push(`Campaign: ${formatDateRange(opts.startDate, opts.endDate)}`);
  lines.push("");
  opts.sites.forEach((s, i) => {
    lines.push(`${i + 1}. ${s.code} – ${s.name}${s.format ? ` (${s.format})` : ""}`);
    const size = s.width_ft > 0 ? formatSize(s.width_ft, s.height_ft) : s.area_sqft ? `${formatNumber(s.area_sqft)} sq.ft` : "";
    lines.push(`   ${[s.location, size, `${formatINR(s.monthlyRate)}/month`].filter(Boolean).join(" · ")}`);
  });
  return lines.join("\n");
}
