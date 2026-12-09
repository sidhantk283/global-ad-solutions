type Cell = string | number | boolean | null | undefined;

function escape(value: Cell) {
  if (value == null) return "";
  const s = String(value);
  // Neutralise spreadsheet formula injection.
  const safe = /^[=+\-@\t\r]/.test(s) ? `'${s}` : s;
  return /[",\n\r]/.test(safe) ? `"${safe.replace(/"/g, '""')}"` : safe;
}

/** CSV with UTF-8 BOM so Excel opens ₹ and Indian names correctly. */
export function toCsv(headers: string[], rows: Cell[][]) {
  return "\uFEFF" + [headers, ...rows].map((r) => r.map(escape).join(",")).join("\r\n");
}
