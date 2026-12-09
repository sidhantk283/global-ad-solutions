import { formatDateRange } from "@/lib/format";
import { rangesOverlap } from "@/lib/pricing";

interface Dated {
  start_date: string;
  end_date: string;
}

/** Campaigns that are running today or start later, soonest first. */
export function currentAndUpcoming<T extends Dated>(items: T[], today: string, limit = 6) {
  return items
    .filter((i) => i.end_date >= today)
    .sort((a, b) => a.start_date.localeCompare(b.start_date))
    .slice(0, limit);
}

export interface BookingRowInput {
  hoarding_id: string;
  start_date: string;
  end_date: string;
}

/** Client-side checks for the booking form; the database still enforces overlaps. */
export function bookingRowProblems(rows: BookingRowInput[], windows: (Dated & { hoarding_id: string })[]) {
  const perRow = rows.map((r, i) => {
    const problems: string[] = [];
    if (r.start_date && r.end_date && r.end_date < r.start_date) problems.push("End date must be on or after the start date");
    if (r.hoarding_id && r.start_date && r.end_date && r.end_date >= r.start_date) {
      for (const w of windows) {
        if (w.hoarding_id === r.hoarding_id && rangesOverlap(r.start_date, r.end_date, w.start_date, w.end_date)) {
          problems.push(`Already booked ${formatDateRange(w.start_date, w.end_date)}`);
        }
      }
      const clash = rows.findIndex(
        (o, j) =>
          j !== i &&
          o.hoarding_id === r.hoarding_id &&
          o.start_date &&
          o.end_date &&
          o.end_date >= o.start_date &&
          rangesOverlap(r.start_date, r.end_date, o.start_date, o.end_date),
      );
      if (clash !== -1) problems.push(`Overlaps row ${clash + 1} for the same hoarding`);
    }
    return problems;
  });
  const incomplete = rows.length === 0 || rows.some((r) => !r.hoarding_id || !r.start_date || !r.end_date);
  return { perRow, incomplete, hasConflicts: perRow.some((p) => p.length > 0) };
}
