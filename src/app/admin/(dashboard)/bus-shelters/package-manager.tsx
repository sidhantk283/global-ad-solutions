"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Archive, ArchiveRestore, Pencil, Plus } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Alert, Field } from "@/components/ui/misc";
import { formatINR, formatNumber } from "@/lib/format";
import { PACKAGE_KIND_LABELS, oneTimeCharges, packageArea, packagePanels, panelLabel } from "@/lib/shelters";
import { PACKAGE_KINDS, type PackageKind, type ShelterPackage, type ShelterPanel } from "@/lib/types";
import { savePackage, setPackageArchived } from "./actions";
import { IconBtn } from "./panel-manager";

export function PackageManager({
  shelterId,
  packages,
  panels,
  canEdit,
}: {
  shelterId: string;
  packages: ShelterPackage[];
  panels: ShelterPanel[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [editing, setEditing] = useState<string | null>(null);
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const livePanels = panels.filter((p) => !p.archived_at);
  const live = packages.filter((k) => !k.archived_at);
  const archived = packages.filter((k) => k.archived_at);

  function setArchived(k: ShelterPackage, value: boolean) {
    if (value && !confirm(`Archive the package “${k.name}”? It disappears from the website and can be restored.`)) return;
    setError(null);
    startTransition(async () => {
      const res = await setPackageArchived(k.id, value);
      if (!res.ok) setError(res.error);
      router.refresh();
    });
  }

  return (
    <section className="card p-6">
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <h2 className="font-display text-lg font-semibold">Packages ({live.length})</h2>
          <p className="text-xs text-navy-500">
            Panels sold together, such as full shelter branding or front + rear. A package shows as available only when all its panels are.
          </p>
        </div>
        {canEdit && editing !== "new" ? (
          <Button type="button" variant="outline" disabled={livePanels.length < 2} onClick={() => setEditing("new")}>
            <Plus className="size-4" /> Add package
          </Button>
        ) : null}
      </div>
      {error ? <div className="mt-4"><Alert tone="error">{error}</Alert></div> : null}
      {livePanels.length < 2 ? <p className="mt-4 text-sm text-navy-500">Add at least two panels before creating a package.</p> : null}
      {editing === "new" ? <PackageEditor shelterId={shelterId} panels={livePanels} onDone={() => setEditing(null)} /> : null}

      <div className={`mt-4 space-y-3 ${pending ? "opacity-60" : ""}`}>
        {live.map((k) =>
          editing === k.id ? (
            <PackageEditor key={k.id} shelterId={shelterId} panels={livePanels} pkg={k} onDone={() => setEditing(null)} />
          ) : (
            <div key={k.id} className="flex flex-wrap items-start justify-between gap-4 rounded-xl border border-navy-100 p-4">
              <div>
                <p className="font-semibold">
                  {k.name} <span className="ml-1 text-xs font-normal text-navy-500">{PACKAGE_KIND_LABELS[k.kind]}</span>
                </p>
                <p className="mt-1 text-sm text-navy-600">
                  {packagePanels(k, livePanels).map(panelLabel).join(" + ") || "No live panels"} · {formatNumber(packageArea(k, livePanels))} sq.ft
                </p>
                {packagePanels(k, livePanels).length < k.panel_ids.length ? (
                  <p className="mt-1 text-xs text-amber-700">Some panels in this package are archived. Edit the package to update it.</p>
                ) : null}
              </div>
              <div className="flex items-center gap-3">
                <div className="text-right">
                  <p className="font-semibold">{formatINR(k.monthly_price)}<span className="text-xs font-normal text-navy-400"> /month</span></p>
                  {oneTimeCharges(k) ? <p className="text-xs text-navy-500">+ {formatINR(oneTimeCharges(k))} one-time</p> : null}
                </div>
                {canEdit ? (
                  <div className="flex">
                    <IconBtn label="Edit package" onClick={() => setEditing(k.id)}><Pencil className="size-3.5" /></IconBtn>
                    <IconBtn label="Archive package" danger onClick={() => setArchived(k, true)}><Archive className="size-3.5" /></IconBtn>
                  </div>
                ) : null}
              </div>
            </div>
          ),
        )}
        {archived.map((k) => (
          <div key={k.id} className="flex items-center justify-between rounded-lg bg-navy-50 px-3 py-2 text-sm text-navy-500">
            <span>Archived: {k.name} · {formatINR(k.monthly_price)}</span>
            {canEdit ? <IconBtn label="Restore package" onClick={() => setArchived(k, false)}><ArchiveRestore className="size-3.5" /></IconBtn> : null}
          </div>
        ))}
      </div>
    </section>
  );
}

const str = (v: unknown) => (v == null ? "" : String(v));

function PackageEditor({
  shelterId,
  panels,
  pkg,
  onDone,
}: {
  shelterId: string;
  panels: ShelterPanel[];
  pkg?: ShelterPackage;
  onDone: () => void;
}) {
  const router = useRouter();
  const [form, setForm] = useState({
    name: pkg?.name ?? "Full shelter branding",
    kind: pkg?.kind ?? ("full_branding" as PackageKind),
    description: str(pkg?.description),
    monthly_price: str(pkg?.monthly_price),
    installation_charge: str(pkg?.installation_charge),
    printing_charge: str(pkg?.printing_charge),
    panel_ids: pkg ? pkg.panel_ids.filter((id) => panels.some((p) => p.id === id)) : panels.map((p) => p.id),
  });
  const [pending, startTransition] = useTransition();
  const [error, setError] = useState<string | null>(null);
  const text = (key: "name" | "kind" | "description" | "monthly_price" | "installation_charge" | "printing_charge") => ({
    value: form[key],
    onChange: (e: React.ChangeEvent<HTMLInputElement | HTMLSelectElement>) => setForm((f) => ({ ...f, [key]: e.target.value })),
  });
  const id = (key: string) => `${pkg?.id ?? "new-package"}-${key}`;
  const separately = panels.filter((p) => form.panel_ids.includes(p.id)).reduce((s, p) => s + p.monthly_price, 0);

  function toggle(panelId: string) {
    setForm((f) => ({
      ...f,
      panel_ids: f.panel_ids.includes(panelId) ? f.panel_ids.filter((x) => x !== panelId) : [...f.panel_ids, panelId],
    }));
  }

  function save() {
    setError(null);
    startTransition(async () => {
      const res = await savePackage(shelterId, pkg?.id ?? null, form);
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
        <Field label="Package name *" htmlFor={id("name")} className="sm:col-span-2"><input id={id("name")} className="input" {...text("name")} /></Field>
        <Field label="Type" htmlFor={id("kind")}>
          <select id={id("kind")} className="input" {...text("kind")}>
            {PACKAGE_KINDS.map((k) => <option key={k} value={k}>{PACKAGE_KIND_LABELS[k]}</option>)}
          </select>
        </Field>
        <Field label="Monthly price (₹) *" htmlFor={id("price")} hint={separately ? `${formatINR(separately)} if booked separately` : undefined}>
          <input id={id("price")} type="number" min="0" step="100" className="input" {...text("monthly_price")} />
        </Field>
        <Field label="Description" htmlFor={id("desc")} className="sm:col-span-2"><input id={id("desc")} className="input" {...text("description")} /></Field>
        <Field label="Installation (₹, one-time)" htmlFor={id("install")}><input id={id("install")} type="number" min="0" step="100" className="input" {...text("installation_charge")} /></Field>
        <Field label="Printing (₹, one-time)" htmlFor={id("print")}><input id={id("print")} type="number" min="0" step="100" className="input" {...text("printing_charge")} /></Field>
      </div>
      <fieldset className="mt-4">
        <legend className="label">Panels included *</legend>
        <div className="flex flex-wrap gap-3">
          {panels.map((p) => (
            <label key={p.id} className="flex items-center gap-2 rounded-lg border border-navy-100 bg-white px-3 py-2 text-sm">
              <input type="checkbox" checked={form.panel_ids.includes(p.id)} onChange={() => toggle(p.id)} className="size-4 accent-navy-900" />
              {panelLabel(p)}
            </label>
          ))}
        </div>
      </fieldset>
      <div className="mt-4 flex justify-end gap-2">
        <Button type="button" variant="ghost" onClick={onDone}>Cancel</Button>
        <Button type="button" disabled={pending} onClick={save}>{pending ? "Saving…" : pkg ? "Save package" : "Add package"}</Button>
      </div>
    </div>
  );
}
