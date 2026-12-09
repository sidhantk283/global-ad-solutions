const inr = new Intl.NumberFormat("en-IN", { style: "currency", currency: "INR", maximumFractionDigits: 0 });
const num = new Intl.NumberFormat("en-IN", { maximumFractionDigits: 2 });

export function formatINR(value: number | null | undefined) {
  return inr.format(Number(value ?? 0));
}

/** ASCII-safe currency for PDF/PPT fonts that lack the ₹ glyph. */
export function formatINRPlain(value: number | null | undefined) {
  return `INR ${num.format(Math.round(Number(value ?? 0)))}`;
}

export function formatNumber(value: number | null | undefined) {
  return num.format(Number(value ?? 0));
}

export function formatSize(width: number, height: number) {
  return `${formatNumber(width)} × ${formatNumber(height)} ft`;
}

export function formatDate(value: string | Date | null | undefined) {
  if (!value) return "—";
  const d = typeof value === "string" ? new Date(value.length === 10 ? `${value}T00:00:00` : value) : value;
  return d.toLocaleDateString("en-IN", { day: "numeric", month: "short", year: "numeric" });
}

export function formatDateRange(start: string | null | undefined, end: string | null | undefined) {
  if (!start && !end) return "—";
  return `${formatDate(start)} – ${formatDate(end)}`;
}

export function matchSummary(count: number) {
  return count === 1 ? "1 site matches your filters" : `${formatNumber(count)} sites match your filters`;
}

export function todayISO() {
  const d = new Date();
  const offset = d.getTimezoneOffset();
  return new Date(d.getTime() - offset * 60_000).toISOString().slice(0, 10);
}

export function slugifyFilename(value: string) {
  return value.replace(/[^a-z0-9-_]+/gi, "-").replace(/-+/g, "-").replace(/^-|-$/g, "").toLowerCase();
}
