"use client";

import Image from "next/image";
import { useRouter } from "next/navigation";
import { useMemo, useState, useTransition } from "react";
import { ArrowDown, ArrowUp, Check, Plus, X } from "lucide-react";
import { clsx } from "clsx";
import { PhotoPlaceholder } from "@/components/public/hoarding-card";
import { HoardingStatusBadge } from "@/components/ui/badges";
import { Button } from "@/components/ui/button";
import { Alert, Field } from "@/components/ui/misc";
import { formatDateRange, formatINR, formatNumber, formatSize } from "@/lib/format";
import { estimateCampaign, rangesOverlap } from "@/lib/pricing";
import type { HoardingStatus } from "@/lib/types";
import { createProposal, updateProposalItems } from "./actions";

export interface BuilderHoarding {
  id: string;
  code: string;
  name: string;
  district: string;
  area: string;
  road: string;
  width_ft: number;
  height_ft: number;
  area_sqft: number;
  status: HoardingStatus;
  rate: number;
  gst: number;
  photo?: string;
}

interface Selected {
  hoarding_id: string;
  monthly_rate: number;
  note: string;
}

export function ProposalBuilder({
  clients,
  hoardings,
  windows,
  initial,
  editId,
}: {
  clients: { id: string; company: string }[];
  hoardings: BuilderHoarding[];
  windows: { hoarding_id: string; start_date: string; end_date: string }[];
  initial: {
    client_id: string;
    enquiry_id: string | null;
    title: string;
    brief: string;
    notes: string;
    start_date: string;
    end_date: string;
    items: Selected[];
  };
  editId?: string;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const [meta, setMeta] = useState({ client_id: initial.client_id, title: initial.title, brief: initial.brief, notes: initial.notes, start_date: initial.start_date, end_date: initial.end_date });
  const [selected, setSelected] = useState<Selected[]>(initial.items);
  const [filter, setFilter] = useState({ q: "", district: "", road: "", maxRate: "", onlyAvailable: true });

  const byId = useMemo(() => new Map(hoardings.map((h) => [h.id, h])), [hoardings]);
  const districts = useMemo(() => [...new Set(hoardings.map((h) => h.district).filter(Boolean))].sort(), [hoardings]);
  const roads = useMemo(() => [...new Set(hoardings.map((h) => h.road).filter(Boolean))].sort(), [hoardings]);
  const hasWindow = Boolean(meta.start_date && meta.end_date && meta.end_date >= meta.start_date);

  const conflicts = (id: string) =>
    hasWindow ? windows.filter((w) => w.hoarding_id === id && rangesOverlap(meta.start_date, meta.end_date, w.start_date, w.end_date)) : [];
  const isPitchable = (h: BuilderHoarding) =>
    h.status !== "under_maintenance" && h.status !== "inactive" && (hasWindow ? conflicts(h.id).length === 0 : h.status === "available");

  const visible = hoardings.filter((h) => {
    if (filter.onlyAvailable && !isPitchable(h)) return false;
    if (filter.district && h.district !== filter.district) return false;
    if (filter.road && h.road !== filter.road) return false;
    if (filter.maxRate && h.rate > Number(filter.maxRate)) return false;
    if (filter.q) {
      const q = filter.q.toLowerCase();
      if (![h.code, h.name, h.area, h.road, h.district].some((v) => v.toLowerCase().includes(q))) return false;
    }
    return true;
  });

  const isSelected = (id: string) => selected.some((s) => s.hoarding_id === id);
  const toggle = (h: BuilderHoarding) =>
    setSelected((prev) => (prev.some((s) => s.hoarding_id === h.id) ? prev.filter((s) => s.hoarding_id !== h.id) : [...prev, { hoarding_id: h.id, monthly_rate: h.rate, note: "" }]));
  const move = (i: number, dir: -1 | 1) =>
    setSelected((prev) => {
      const next = [...prev];
      const j = i + dir;
      if (j < 0 || j >= next.length) return prev;
      [next[i], next[j]] = [next[j], next[i]];
      return next;
    });

  const estimate = hasWindow
    ? estimateCampaign(selected.map((s) => ({ monthlyRate: s.monthly_rate, gstPercent: byId.get(s.hoarding_id)?.gst ?? 18 })), meta.start_date, meta.end_date)
    : null;

  function save() {
    setError(null);
    startTransition(async () => {
      const payload = { ...meta, enquiry_id: initial.enquiry_id, items: selected };
      const res = editId ? await updateProposalItems(editId, payload) : await createProposal(payload);
      if (!res.ok) return setError(res.error);
      router.push(`/admin/proposals/${res.data!.id}`);
      router.refresh();
    });
  }

  return (
    <div className="space-y-6">
      {error ? <Alert tone="error">{error}</Alert> : null}

      <section className="card grid gap-5 p-6 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Client *" htmlFor="client" className="lg:col-span-2">
          <select id="client" className="input" value={meta.client_id} disabled={Boolean(editId)} onChange={(e) => setMeta((m) => ({ ...m, client_id: e.target.value }))}>
            <option value="">Select client…</option>
            {clients.map((c) => <option key={c.id} value={c.id}>{c.company}</option>)}
          </select>
        </Field>
        <Field label="Campaign start *" htmlFor="start"><input id="start" type="date" className="input" value={meta.start_date} onChange={(e) => setMeta((m) => ({ ...m, start_date: e.target.value }))} /></Field>
        <Field label="Campaign end *" htmlFor="end"><input id="end" type="date" className="input" min={meta.start_date} value={meta.end_date} onChange={(e) => setMeta((m) => ({ ...m, end_date: e.target.value }))} /></Field>
        <Field label="Proposal title *" htmlFor="title" className="sm:col-span-2"><input id="title" className="input" value={meta.title} onChange={(e) => setMeta((m) => ({ ...m, title: e.target.value }))} placeholder="Monsoon launch – North Goa highways" /></Field>
        <Field label="Campaign brief" htmlFor="brief" className="sm:col-span-2"><textarea id="brief" rows={2} className="input" value={meta.brief} onChange={(e) => setMeta((m) => ({ ...m, brief: e.target.value }))} placeholder="Objective, audience, key message" /></Field>
        <Field label="Why these sites (shown in proposal)" htmlFor="notes" className="sm:col-span-2 lg:col-span-4"><textarea id="notes" rows={2} className="input" value={meta.notes} onChange={(e) => setMeta((m) => ({ ...m, notes: e.target.value }))} /></Field>
      </section>

      <div className="grid gap-6 xl:grid-cols-[1.4fr_1fr]">
        <section className="card p-6">
          <div className="flex flex-wrap items-center justify-between gap-3">
            <h2 className="font-display text-lg font-semibold">Inventory ({visible.length})</h2>
            <label className="flex items-center gap-2 text-sm">
              <input type="checkbox" className="size-4 accent-navy-900" checked={filter.onlyAvailable} onChange={(e) => setFilter((f) => ({ ...f, onlyAvailable: e.target.checked }))} />
              {hasWindow ? `Only free ${formatDateRange(meta.start_date, meta.end_date)}` : "Only currently available"}
            </label>
          </div>
          <div className="mt-4 grid grid-cols-2 gap-2">
            <input className="input" placeholder="Search…" aria-label="Search inventory" value={filter.q} onChange={(e) => setFilter((f) => ({ ...f, q: e.target.value }))} />
            <select className="input" value={filter.district} onChange={(e) => setFilter((f) => ({ ...f, district: e.target.value }))} aria-label="District">
              <option value="">All districts</option>
              {districts.map((d) => <option key={d}>{d}</option>)}
            </select>
            <select className="input" value={filter.road} onChange={(e) => setFilter((f) => ({ ...f, road: e.target.value }))} aria-label="Road">
              <option value="">All roads</option>
              {roads.map((r) => <option key={r}>{r}</option>)}
            </select>
            <input className="input" type="number" min={0} placeholder="Max ₹/month" aria-label="Maximum monthly rate" value={filter.maxRate} onChange={(e) => setFilter((f) => ({ ...f, maxRate: e.target.value }))} />
          </div>
          <ul className="mt-4 max-h-[640px] divide-y divide-navy-50 overflow-y-auto pr-1">
            {visible.map((h) => {
              const on = isSelected(h.id);
              const clash = conflicts(h.id);
              return (
                <li key={h.id}>
                  <button type="button" onClick={() => toggle(h)} className={clsx("flex w-full items-center gap-3 rounded-lg p-2 text-left transition", on ? "bg-gold-50" : "hover:bg-navy-50/60")}>
                    <div className="relative size-14 shrink-0 overflow-hidden rounded-md bg-navy-100">
                      {h.photo ? <Image src={h.photo} alt="" fill sizes="56px" className="object-cover" /> : <PhotoPlaceholder label="" />}
                    </div>
                    <div className="min-w-0 flex-1">
                      <p className="text-sm"><b>{h.code}</b> · {h.name}</p>
                      <p className="text-xs text-navy-500">{[h.area, h.district, h.road].filter(Boolean).join(" · ")} · {formatSize(h.width_ft, h.height_ft)} · {formatNumber(h.area_sqft)} sq.ft</p>
                      {clash.length ? <p className="text-xs text-rose-700">Booked {clash.map((c) => formatDateRange(c.start_date, c.end_date)).join(", ")}</p> : null}
                    </div>
                    <div className="text-right">
                      <p className="text-sm font-semibold">{formatINR(h.rate)}</p>
                      <HoardingStatusBadge status={h.status} />
                    </div>
                    <span className={clsx("grid size-7 shrink-0 place-items-center rounded-full", on ? "bg-navy-900 text-white" : "border border-navy-200 text-navy-400")}>
                      {on ? <Check className="size-4" /> : <Plus className="size-4" />}
                    </span>
                  </button>
                </li>
              );
            })}
            {visible.length === 0 ? <li className="p-6 text-center text-sm text-navy-500">No hoardings match. Untick the availability filter or widen the dates.</li> : null}
          </ul>
        </section>

        <section className="card p-6 xl:sticky xl:top-6 xl:self-start">
          <h2 className="font-display text-lg font-semibold">Pitch pack ({selected.length})</h2>
          {selected.length === 0 ? <p className="mt-3 text-sm text-navy-500">Select hoardings from the inventory list.</p> : null}
          <ol className="mt-4 space-y-3">
            {selected.map((s, i) => {
              const h = byId.get(s.hoarding_id);
              if (!h) {
                return (
                  <li key={s.hoarding_id} className="flex items-center justify-between gap-2 rounded-xl border border-amber-200 bg-amber-50 p-3 text-sm text-amber-900">
                    <span>This hoarding has been archived and can&rsquo;t be pitched.</span>
                    <button
                      type="button"
                      onClick={() => setSelected((list) => list.filter((x) => x.hoarding_id !== s.hoarding_id))}
                      className="p-1 text-amber-700 hover:text-rose-600"
                      aria-label="Remove"
                    >
                      <X className="size-3.5" />
                    </button>
                  </li>
                );
              }
              return (
                <li key={s.hoarding_id} className="rounded-xl border border-navy-100 p-3">
                  <div className="flex items-start gap-2">
                    <span className="grid size-6 shrink-0 place-items-center rounded-full bg-navy-950 text-[11px] font-bold text-gold-500">{i + 1}</span>
                    <div className="min-w-0 flex-1">
                      <p className="truncate text-sm font-semibold">{h.code} · {h.name}</p>
                      <p className="text-xs text-navy-500">{h.area || h.district}</p>
                    </div>
                    <button type="button" onClick={() => move(i, -1)} className="p-1 text-navy-400 hover:text-navy-900" aria-label="Move up"><ArrowUp className="size-3.5" /></button>
                    <button type="button" onClick={() => move(i, 1)} className="p-1 text-navy-400 hover:text-navy-900" aria-label="Move down"><ArrowDown className="size-3.5" /></button>
                    <button type="button" onClick={() => toggle(h)} className="p-1 text-navy-400 hover:text-rose-600" aria-label="Remove"><X className="size-3.5" /></button>
                  </div>
                  <div className="mt-2 grid grid-cols-[120px_1fr] gap-2">
                    <input
                      type="number"
                      min={0}
                      aria-label="Monthly rate"
                      className="input"
                      value={s.monthly_rate}
                      onChange={(e) => setSelected((prev) => prev.map((x) => (x.hoarding_id === s.hoarding_id ? { ...x, monthly_rate: Number(e.target.value) } : x)))}
                    />
                    <input
                      aria-label="Note"
                      className="input"
                      placeholder="Why this site (optional)"
                      value={s.note}
                      onChange={(e) => setSelected((prev) => prev.map((x) => (x.hoarding_id === s.hoarding_id ? { ...x, note: e.target.value } : x)))}
                    />
                  </div>
                </li>
              );
            })}
          </ol>
          {estimate && selected.length ? (
            <dl className="mt-5 space-y-1 rounded-xl bg-navy-50 p-4 text-sm">
              <div className="flex justify-between"><dt className="text-navy-500">Duration</dt><dd>{estimate.days} days ({formatNumber(estimate.months)} months)</dd></div>
              <div className="flex justify-between"><dt className="text-navy-500">Rental</dt><dd>{formatINR(estimate.subtotal)}</dd></div>
              <div className="flex justify-between"><dt className="text-navy-500">GST</dt><dd>{formatINR(estimate.gst)}</dd></div>
              <div className="flex justify-between border-t border-navy-200 pt-1 font-semibold"><dt>Estimated total</dt><dd>{formatINR(estimate.total)}</dd></div>
            </dl>
          ) : null}
          <Button variant="gold" size="lg" className="mt-5 w-full" onClick={save} disabled={pending || !meta.client_id || !selected.length || !hasWindow || !meta.title}>
            {pending ? "Saving…" : editId ? "Save draft" : "Create pitch pack"}
          </Button>
        </section>
      </div>
    </div>
  );
}
