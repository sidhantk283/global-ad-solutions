"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, Field } from "@/components/ui/misc";
import { bookingRowProblems } from "@/lib/bookings";
import { formatINR } from "@/lib/format";
import { campaignMonths } from "@/lib/pricing";
import { createBooking } from "./actions";

export interface BookingHoardingOption {
  id: string;
  code: string;
  name: string;
  rate: number;
  status: string;
}

interface Row {
  hoarding_id: string;
  start_date: string;
  end_date: string;
  monthly_rate: string;
}

export function BookingForm({
  clients,
  hoardings,
  windows,
  initial,
}: {
  clients: { id: string; company: string }[];
  hoardings: BookingHoardingOption[];
  windows: { hoarding_id: string; start_date: string; end_date: string }[];
  initial: { client_id: string; enquiry_id: string | null; proposal_id: string | null; rows: Row[] };
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [clientId, setClientId] = useState(initial.client_id);
  const [notes, setNotes] = useState("");
  const [rows, setRows] = useState<Row[]>(initial.rows.length ? initial.rows : [{ hoarding_id: "", start_date: "", end_date: "", monthly_rate: "" }]);

  const byId = new Map(hoardings.map((h) => [h.id, h]));
  const { perRow, incomplete, hasConflicts } = bookingRowProblems(rows, windows);
  const total = rows.reduce(
    (s, r) => s + (r.start_date && r.end_date && r.end_date >= r.start_date ? Number(r.monthly_rate || 0) * campaignMonths(r.start_date, r.end_date) : 0),
    0,
  );

  const update = (i: number, patch: Partial<Row>) => setRows((prev) => prev.map((r, j) => (j === i ? { ...r, ...patch } : r)));

  function submit() {
    setError(null);
    startTransition(async () => {
      const res = await createBooking({
        client_id: clientId,
        enquiry_id: initial.enquiry_id,
        proposal_id: initial.proposal_id,
        notes,
        items: rows.map((r) => ({ ...r, monthly_rate: Number(r.monthly_rate || 0) })),
      });
      if (!res.ok) return setError(res.error);
      router.push(`/admin/bookings/${res.data!.id}`);
    });
  }

  return (
    <div className="space-y-6">
      {error ? <Alert tone="error">{error}</Alert> : null}
      <section className="card grid gap-5 p-6 sm:grid-cols-2">
        <Field label="Client *" htmlFor="client">
          <select id="client" className="input" value={clientId} onChange={(e) => setClientId(e.target.value)}>
            <option value="">Select client…</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.company}</option>)}
          </select>
        </Field>
        <Field label="Notes" htmlFor="notes">
          <input id="notes" className="input" value={notes} onChange={(e) => setNotes(e.target.value)} placeholder="PO number, payment terms…" />
        </Field>
      </section>

      <section className="card p-6">
        <div className="flex items-center justify-between">
          <h2 className="font-display text-lg font-semibold">Hoardings & dates</h2>
          <Button variant="ghost" size="sm" onClick={() => setRows((r) => [...r, { hoarding_id: "", start_date: r.at(-1)?.start_date ?? "", end_date: r.at(-1)?.end_date ?? "", monthly_rate: "" }])}>
            <Plus className="size-3.5" /> Add hoarding
          </Button>
        </div>
        <div className="mt-4 space-y-3">
          {rows.length === 0 ? <p className="text-sm text-navy-500">Add at least one hoarding to confirm a booking.</p> : null}
          {rows.map((r, i) => {
            const problems = perRow[i];
            return (
              <div key={i} className={`rounded-xl border p-3 ${problems.length ? "border-rose-300 bg-rose-50/50" : "border-navy-100"}`}>
                <div className="grid gap-3 sm:grid-cols-[2fr_1fr_1fr_1fr_auto]">
                  <select
                    aria-label="Hoarding"
                    className="input"
                    value={r.hoarding_id}
                    onChange={(e) => update(i, { hoarding_id: e.target.value, monthly_rate: String(byId.get(e.target.value)?.rate ?? "") })}
                  >
                    <option value="">Select hoarding…</option>
                    {hoardings.map((h) => <option key={h.id} value={h.id}>{h.code} · {h.name}</option>)}
                  </select>
                  <input aria-label="Start date" type="date" className="input" value={r.start_date} onChange={(e) => update(i, { start_date: e.target.value })} />
                  <input aria-label="End date" type="date" className="input" min={r.start_date} value={r.end_date} onChange={(e) => update(i, { end_date: e.target.value })} />
                  <input aria-label="Monthly rate" type="number" min={0} className="input" value={r.monthly_rate} onChange={(e) => update(i, { monthly_rate: e.target.value })} placeholder="₹/month" />
                  <button type="button" onClick={() => setRows((prev) => prev.filter((_, j) => j !== i))} className="p-2 text-navy-400 hover:text-rose-600" aria-label="Remove row">
                    <Trash2 className="size-4" />
                  </button>
                </div>
                {problems.map((p) => (
                  <p key={p} className="mt-2 text-xs font-medium text-rose-700">{p}</p>
                ))}
              </div>
            );
          })}
        </div>
        <div className="mt-6 flex flex-wrap items-center justify-between gap-4 border-t border-navy-100 pt-4">
          <p className="text-sm text-navy-600">Estimated rental (pro-rata, excl. GST): <b className="text-navy-950">{formatINR(total)}</b></p>
          <Button size="lg" onClick={submit} disabled={pending || !clientId || hasConflicts || incomplete}>
            {pending ? "Confirming…" : "Confirm booking"}
          </Button>
        </div>
        {hasConflicts ? <p className="mt-2 text-right text-xs text-rose-700">Resolve the highlighted rows before confirming.</p> : null}
      </section>
    </div>
  );
}
