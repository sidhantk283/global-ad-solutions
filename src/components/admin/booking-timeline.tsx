import Link from "next/link";

export interface TimelineRow {
  hoardingId: string;
  code: string;
  name: string;
  bars: { start: string; end: string; label: string; href: string }[];
}

const DAY = 86_400_000;
const toTime = (iso: string) => new Date(`${iso}T00:00:00Z`).getTime();

/** Gantt-style view of booked windows across a date range. */
export function BookingTimeline({ rows, from, days = 120 }: { rows: TimelineRow[]; from: string; days?: number }) {
  const start = toTime(from);
  const end = start + days * DAY;
  const months: { label: string; left: number }[] = [];
  const cursor = new Date(start);
  cursor.setUTCDate(1);
  while (cursor.getTime() < end) {
    const t = Math.max(cursor.getTime(), start);
    months.push({ label: cursor.toLocaleDateString("en-IN", { month: "short", year: "2-digit", timeZone: "UTC" }), left: ((t - start) / (end - start)) * 100 });
    cursor.setUTCMonth(cursor.getUTCMonth() + 1);
  }

  if (!rows.length) return <p className="text-sm text-navy-500">No bookings in the next {days} days.</p>;

  return (
    <div className="overflow-x-auto">
      <div className="min-w-[720px]">
        <div className="relative ml-44 h-6 border-b border-navy-100 text-[11px] text-navy-400">
          {months.map((m) => (
            <span key={m.label} className="absolute top-0 border-l border-navy-100 pl-1 whitespace-nowrap" style={{ left: `${m.left}%` }}>{m.label}</span>
          ))}
        </div>
        {rows.map((r) => (
          <div key={r.hoardingId} className="flex items-center border-b border-navy-50 py-1.5">
            <Link href={`/admin/hoardings/${r.hoardingId}`} className="w-44 shrink-0 truncate pr-3 text-xs">
              <b className="text-navy-900">{r.code}</b> <span className="text-navy-400">{r.name}</span>
            </Link>
            <div className="relative h-6 flex-1 rounded bg-navy-50/60">
              {r.bars.map((b) => {
                const s = Math.max(toTime(b.start), start);
                const e = Math.min(toTime(b.end) + DAY, end);
                if (e <= s) return null;
                return (
                  <Link
                    key={`${b.start}-${b.href}`}
                    href={b.href}
                    title={`${b.label}: ${b.start} → ${b.end}`}
                    className="absolute top-0.5 bottom-0.5 truncate rounded bg-navy-800 px-1.5 text-[10px] leading-5 text-white hover:bg-gold-600"
                    style={{ left: `${((s - start) / (end - start)) * 100}%`, width: `${((e - s) / (end - start)) * 100}%` }}
                  >
                    {b.label}
                  </Link>
                );
              })}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
}
