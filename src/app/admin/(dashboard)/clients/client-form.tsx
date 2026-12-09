"use client";

import { useRouter } from "next/navigation";
import { useState, useTransition } from "react";
import { Plus, Trash2 } from "lucide-react";
import { clsx } from "clsx";
import { Button } from "@/components/ui/button";
import { Alert, Field } from "@/components/ui/misc";
import { CLIENT_TAGS, type Client, type ClientTag, type ExtraContact } from "@/lib/types";
import { saveClient } from "./actions";

export function ClientForm({ client, onSaved }: { client?: Client; onSaved?: (id: string) => void }) {
  const router = useRouter();
  const [pending, startTransition] = useTransition();
  const [message, setMessage] = useState<{ tone: "success" | "error"; text: string } | null>(null);
  const [tags, setTags] = useState<ClientTag[]>(client?.tags ?? []);
  const [contacts, setContacts] = useState<ExtraContact[]>(client?.extra_contacts ?? []);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload = {
      company: String(fd.get("company") ?? ""),
      brand: String(fd.get("brand") ?? ""),
      contact_name: String(fd.get("contact_name") ?? ""),
      phone: String(fd.get("phone") ?? ""),
      email: String(fd.get("email") ?? ""),
      gstin: String(fd.get("gstin") ?? ""),
      address: String(fd.get("address") ?? ""),
      notes: String(fd.get("notes") ?? ""),
      tags,
      extra_contacts: contacts,
    };
    setMessage(null);
    startTransition(async () => {
      const res = await saveClient(client?.id ?? null, payload);
      if (!res.ok) return setMessage({ tone: "error", text: res.error });
      if (onSaved) return onSaved(res.data!.id);
      if (!client) router.push(`/admin/clients/${res.data!.id}`);
      else {
        setMessage({ tone: "success", text: "Saved." });
        router.refresh();
      }
    });
  }

  return (
    <form onSubmit={onSubmit} className="card space-y-5 p-6">
      {message ? <Alert tone={message.tone}>{message.text}</Alert> : null}
      <div className="grid gap-5 sm:grid-cols-2">
        <Field label="Company *" htmlFor="company"><input id="company" name="company" required defaultValue={client?.company} className="input" /></Field>
        <Field label="Brand" htmlFor="brand"><input id="brand" name="brand" defaultValue={client?.brand} className="input" /></Field>
        <Field label="Primary contact" htmlFor="contact_name"><input id="contact_name" name="contact_name" defaultValue={client?.contact_name} className="input" /></Field>
        <Field label="Phone" htmlFor="phone"><input id="phone" name="phone" type="tel" defaultValue={client?.phone} className="input" /></Field>
        <Field label="Email" htmlFor="email"><input id="email" name="email" type="email" defaultValue={client?.email} className="input" /></Field>
        <Field label="GSTIN" htmlFor="gstin"><input id="gstin" name="gstin" defaultValue={client?.gstin} className="input uppercase" maxLength={15} /></Field>
        <Field label="Address" htmlFor="address" className="sm:col-span-2"><textarea id="address" name="address" rows={2} defaultValue={client?.address} className="input" /></Field>
      </div>

      <div>
        <p className="label">Tags</p>
        <div className="flex flex-wrap gap-2">
          {CLIENT_TAGS.map((t) => {
            const on = tags.includes(t);
            return (
              <button
                key={t}
                type="button"
                onClick={() => setTags((prev) => (on ? prev.filter((x) => x !== t) : [...prev, t]))}
                className={clsx(
                  "rounded-full px-3 py-1 text-xs font-medium capitalize ring-1 transition",
                  on ? "bg-navy-900 text-white ring-navy-900" : "bg-white text-navy-600 ring-navy-200 hover:ring-navy-400",
                )}
              >
                {t}
              </button>
            );
          })}
        </div>
      </div>

      <div>
        <div className="flex items-center justify-between">
          <p className="label">Additional contacts</p>
          <Button type="button" variant="ghost" size="sm" onClick={() => setContacts((c) => [...c, { name: "", phone: "", email: "", role: "" }])}>
            <Plus className="size-3.5" /> Add contact
          </Button>
        </div>
        <div className="space-y-2">
          {contacts.map((c, i) => (
            <div key={i} className="grid gap-2 sm:grid-cols-[1fr_1fr_1fr_1fr_auto]">
              {(["name", "role", "phone", "email"] as const).map((k) => (
                <input
                  key={k}
                  placeholder={k[0].toUpperCase() + k.slice(1)}
                  value={c[k]}
                  onChange={(e) => setContacts((prev) => prev.map((x, j) => (j === i ? { ...x, [k]: e.target.value } : x)))}
                  className="input"
                />
              ))}
              <button type="button" onClick={() => setContacts((prev) => prev.filter((_, j) => j !== i))} className="p-2 text-navy-400 hover:text-rose-600" aria-label="Remove contact">
                <Trash2 className="size-4" />
              </button>
            </div>
          ))}
        </div>
      </div>

      <Field label="Internal notes" htmlFor="notes"><textarea id="notes" name="notes" rows={3} defaultValue={client?.notes} className="input" /></Field>

      <div className="flex justify-end">
        <Button type="submit" disabled={pending}>{pending ? "Saving…" : client ? "Save client" : "Create client"}</Button>
      </div>
    </form>
  );
}
