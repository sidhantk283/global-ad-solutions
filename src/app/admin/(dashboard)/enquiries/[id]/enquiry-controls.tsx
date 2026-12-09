"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Alert, Field } from "@/components/ui/misc";
import { ENQUIRY_STATUS_META } from "@/lib/status";
import { ENQUIRY_STATUSES, type EnquiryStatus } from "@/lib/types";
import { attachEnquiryToClient, convertEnquiryToClient, updateEnquiry } from "../actions";

export function EnquiryControls({
  id,
  status,
  adminNotes,
  clientId,
  clients,
  canEdit,
}: {
  id: string;
  status: EnquiryStatus;
  adminNotes: string;
  clientId: string | null;
  clients: { id: string; company: string }[];
  canEdit: boolean;
}) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [form, setForm] = useState({ status, admin_notes: adminNotes });
  const [attachId, setAttachId] = useState(clientId ?? "");

  const run = (fn: () => Promise<{ ok: boolean; error?: string; message?: string }>) =>
    startTransition(async () => {
      const res = await fn();
      setMsg(res.ok ? { tone: "success", text: res.message ?? "Done" } : { tone: "error", text: res.error ?? "Failed" });
      router.refresh();
    });

  if (!canEdit) return null;

  return (
    <div className="space-y-6">
      {msg ? <Alert tone={msg.tone}>{msg.text}</Alert> : null}
      <section className="card space-y-4 p-6">
        <h2 className="font-display text-lg font-semibold">Pipeline</h2>
        <Field label="Status" htmlFor="status">
          <select id="status" className="input" value={form.status} onChange={(e) => setForm((f) => ({ ...f, status: e.target.value as EnquiryStatus }))}>
            {ENQUIRY_STATUSES.map((s) => <option key={s} value={s}>{ENQUIRY_STATUS_META[s].label}</option>)}
          </select>
        </Field>
        <Field label="Internal notes" htmlFor="admin_notes">
          <textarea id="admin_notes" rows={4} className="input" value={form.admin_notes} onChange={(e) => setForm((f) => ({ ...f, admin_notes: e.target.value }))} />
        </Field>
        <Button disabled={pending} onClick={() => run(() => updateEnquiry(id, form))}>Save</Button>
      </section>

      <section className="card space-y-4 p-6">
        <h2 className="font-display text-lg font-semibold">Client record</h2>
        {!clientId ? (
          <Button variant="gold" disabled={pending} onClick={() => run(() => convertEnquiryToClient(id))}>Create new client from enquiry</Button>
        ) : null}
        <Field label={clientId ? "Linked client" : "…or attach to existing client"} htmlFor="attach">
          <div className="flex gap-2">
            <select id="attach" className="input" value={attachId} onChange={(e) => setAttachId(e.target.value)}>
              <option value="">— none —</option>
              {clients.map((c) => <option key={c.id} value={c.id}>{c.company}</option>)}
            </select>
            <Button variant="outline" disabled={pending || attachId === (clientId ?? "")} onClick={() => run(() => attachEnquiryToClient(id, attachId || null))}>
              Link
            </Button>
          </div>
        </Field>
      </section>
    </div>
  );
}
