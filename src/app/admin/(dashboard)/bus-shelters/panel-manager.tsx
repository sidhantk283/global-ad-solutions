"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Archive, ArchiveRestore, Lightbulb, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, Field } from "@/components/ui/misc";
import { formatINR, formatNumber, formatSize } from "@/lib/format";
import { PANEL_FACE_LABELS, oneTimeCharges, panelLabel } from "@/lib/shelters";
import { HOARDING_STATUS_META } from "@/lib/status";
import { HOARDING_STATUSES, PANEL_FACES, type HoardingStatus, type PanelFace, type ShelterPanel } from "@/lib/types";
import { savePanel, setPanelArchived, setPanelStatus } from "./actions";

const PANEL_STATUSES = HOARDING_STATUSES;

export function PanelManager({ shelterId, panels, canEdit }: { shelterId: string; panels: ShelterPanel[]; canEdit: boolean }) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | null>(null);
  const [showArchived, setShowArchived] = useState(false);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const live = panels.filter((p) => !p.archived_at);
  const archived = panels.filter((p) => p.archived_at);

  function run(action: () => Promise<{ ok: boolean; error?: string }>) {
    setError(null);
    startTransition(async () => {
      const res = await action();
      if (!res.ok) setError(res.error ?? "Something went wrong");
      router.refresh();
    });
  }

  return (
    <section className="card p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold">Advertising panels ({live.length})</h2>
          <p className="text-xs text-navy-500">
            Each face of the shelter with its own size, price and availability. Untick &ldquo;sold individually&rdquo; for faces only offered in a package.
          </p>
        </div>
        {canEdit && editing !== "new" ? (
          <Button type="button" variant="outline" onClick={() => setEditing("new")}><Plus className="size-4" /> Add panel</Button>
        ) : null}
      </div>
      {error ? <div className="mt-4"><Alert tone="error">{error}</Alert></div> : null}
      {editing === "new" ? (
        <PanelEditor shelterId={shelterId} onDone={() => setEditing(null)} />
      ) : null}

      {live.length === 0 && editing !== "new" ? (
        <p className="mt-6 rounded-xl border border-dashed border-navy-200 p-8 text-center text-sm text-navy-400">
          No panels yet. Add the front, rear and side faces this shelter offers.
        </p>
      ) : (
        <div className={`mt-6 overflow-x-auto ${pending ? "opacity-60" : ""}`}>
          <table className="table-base">
            <thead>
              <tr><th>Panel</th><th>Size</th><th className="text-right">Monthly</th><th className="text-right">One-time</th><th>Status</th><th /></tr>
            </thead>
            <tbody>
              {live.map((p) =>
                editing === p.id ? (
                  <tr key={p.id}>
                    <td colSpan={6}><PanelEditor shelterId={shelterId} panel={p} onDone={() => setEditing(null)} /></td>
                  </tr>
                ) : (
                  <tr key={p.id}>
                    <td>
                      <p className="font-semibold">{panelLabel(p)}</p>
                      <p className="flex flex-wrap gap-2 text-xs text-navy-500">
                        {p.backlit ? <span className="inline-flex items-center gap-0.5"><Lightbulb className="size-3" /> Backlit</span> : null}
                        {p.sold_individually ? null : <span>Package only</span>}
                      </p>
                    </td>
                    <td className="whitespace-nowrap text-navy-600">
                      {formatSize(p.width_ft, p.height_ft)}
                      <span className="block text-xs text-navy-400">{formatNumber(p.area_sqft)} sq.ft</span>
                    </td>
                    <td className="text-right font-medium whitespace-nowrap">{formatINR(p.monthly_price)}</td>
                    <td className="text-right text-xs whitespace-nowrap text-navy-600">
                      {p.installation_charge ? <span className="block">Install {formatINR(p.installation_charge)}</span> : null}
                      {p.printing_charge ? <span className="block">Print {formatINR(p.printing_charge)}</span> : null}
                      {oneTimeCharges(p) ? null : "—"}
                    </td>
                    <td>
                      <select
                        aria-label={`Status of ${panelLabel(p)}`}
                        className="input py-1 text-xs"
                        value={p.status}
                        disabled={!canEdit || pending}
                        onChange={(e) => run(() => setPanelStatus(p.id, e.target.value as HoardingStatus))}
                      >
                        {PANEL_STATUSES.map((s) => <option key={s} value={s}>{HOARDING_STATUS_META[s].label}</option>)}
                      </select>
                    </td>
                    <td className="text-right whitespace-nowrap">
                      {canEdit ? (
                        <>
                          <IconBtn label="Edit panel" onClick={() => setEditing(p.id)}><Pencil className="size-3.5" /></IconBtn>
                          <IconBtn
                            label="Archive panel"
                            danger
                            onClick={() => {
                              if (confirm(`Archive the ${panelLabel(p).toLowerCase()}? It disappears from the website and from packages, and can be restored.`)) {
                                run(() => setPanelArchived(p.id, true));
                              }
                            }}
                          >
                            <Archive className="size-3.5" />
                          </IconBtn>
                        </>
                      ) : null}
                    </td>
                  </tr>
                ),
              )}
            </tbody>
          </table>
        </div>
      )}

      {archived.length ? (
        <div className="mt-4 text-sm">
          <button type="button" className="text-navy-500 underline" onClick={() => setShowArchived((v) => !v)}>
            {showArchived ? "Hide" : "Show"} archived panels ({archived.length})
          </button>
          {showArchived ? (
            <ul className="mt-2 space-y-1">
              {archived.map((p) => (
                <li key={p.id} className="flex items-center justify-between rounded-lg bg-navy-50 px-3 py-2 text-navy-600">
                  <span>{panelLabel(p)} · {formatSize(p.width_ft, p.height_ft)} · {formatINR(p.monthly_price)}</span>
                  {canEdit ? (
                    <IconBtn label="Restore panel" onClick={() => run(() => setPanelArchived(p.id, false))}><ArchiveRestore className="size-3.5" /></IconBtn>
                  ) : null}
                </li>
              ))}
            </ul>
          ) : null}
        </div>
      ) : null}
    </section>
  );
}

const str = (v: unknown) => (v == null ? "" : String(v));

function PanelEditor({ shelterId, panel, onDone }: { shelterId: string; panel?: ShelterPanel; onDone: () => void }) {
  const router = useRouter();
  const [form, setForm] = useState({
    face: panel?.face ?? ("front" as PanelFace),
    label: str(panel?.label),
    width_ft: str(panel?.width_ft),
    height_ft: str(panel?.height_ft),
    backlit: panel?.backlit ?? false,
    monthly_price: str(panel?.monthly_price),
    installation_charge: str(panel?.installation_charge),
    printing_charge: str(panel?.printing_charge),
    sold_individually: panel?.sold_individually ?? true,
    status: panel?.status ?? ("available" as HoardingStatus),
  });
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const area = Number(form.width_ft) * Number(form.height_ft);
  const text = (key: keyof typeof form) => ({
    value: form[key] as string,
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [key]: e.target.value })),
  });
  const id = (key: string) => `${panel?.id ?? "new"}-${key}`;

  function save() {
    setError(null);
    startTransition(async () => {
      const res = await savePanel(shelterId, panel?.id ?? null, form);
      if (!res.ok) {
        setError(res.error);
        return;
      }
      onDone();
      router.refresh();
    });
  }

  return (
    <div className="mt-4 rounded-xl border border-navy-100 bg-navy-50/50 p-4">
      {error ? <div className="mb-3"><Alert tone="error">{error}</Alert></div> : null}
      <div className="grid gap-4 sm:grid-cols-2 lg:grid-cols-4">
        <Field label="Face *" htmlFor={id("face")}>
          <select id={id("face")} className="input" {...text("face")}>
            {PANEL_FACES.map((f) => <option key={f} value={f}>{PANEL_FACE_LABELS[f]}</option>)}
          </select>
        </Field>
        <Field label="Label" htmlFor={id("label")} hint="Optional, e.g. “Left inner”">
          <input id={id("label")} className="input" {...text("label")} />
        </Field>
        <Field label="Width (ft) *" htmlFor={id("w")}><input id={id("w")} type="number" min="0" step="0.01" className="input" {...text("width_ft")} /></Field>
        <Field label="Height (ft) *" htmlFor={id("h")} hint={area > 0 ? `${formatNumber(area)} sq.ft` : undefined}>
          <input id={id("h")} type="number" min="0" step="0.01" className="input" {...text("height_ft")} />
        </Field>
        <Field label="Monthly price (₹) *" htmlFor={id("price")}><input id={id("price")} type="number" min="0" step="100" className="input" {...text("monthly_price")} /></Field>
        <Field label="Installation (₹, one-time)" htmlFor={id("install")}><input id={id("install")} type="number" min="0" step="100" className="input" {...text("installation_charge")} /></Field>
        <Field label="Printing (₹, one-time)" htmlFor={id("print")}><input id={id("print")} type="number" min="0" step="100" className="input" {...text("printing_charge")} /></Field>
        <Field label="Status" htmlFor={id("status")}>
          <select id={id("status")} className="input" {...text("status")}>
            {PANEL_STATUSES.map((s) => <option key={s} value={s}>{HOARDING_STATUS_META[s].label}</option>)}
          </select>
        </Field>
      </div>
      <div className="mt-4 flex flex-wrap items-center justify-between gap-4">
        <div className="flex flex-wrap gap-6">
          <label className="flex items-center gap-2 text-sm">
            <input type="checkbox" checked={form.backlit} onChange={(e) => setForm((f) => ({ ...f, backlit: e.target.checked }))} className="size-4 accent-navy-900" />
            Backlit panel
          </label>
          <label className="flex items-center gap-2 text-sm">
            <input
              type="checkbox"
              checked={form.sold_individually}
              onChange={(e) => setForm((f) => ({ ...f, sold_individually: e.target.checked }))}
              className="size-4 accent-navy-900"
            />
            Sold individually
          </label>
        </div>
        <div className="flex gap-2">
          <Button type="button" variant="ghost" onClick={onDone}>Cancel</Button>
          <Button type="button" disabled={pending} onClick={save}>{pending ? "Saving…" : panel ? "Save panel" : "Add panel"}</Button>
        </div>
      </div>
    </div>
  );
}

export function IconBtn({
  children,
  label,
  onClick,
  danger,
}: {
  children: React.ReactNode;
  label: string;
  onClick: () => void;
  danger?: boolean;
}) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      onClick={onClick}
      className={`rounded-md p-1.5 transition ${danger ? "text-rose-600 hover:bg-rose-50" : "text-navy-600 hover:bg-navy-50"}`}
    >
      {children}
    </button>
  );
}
