"use client";

import { useState, useTransition } from "react";
import { Button } from "@/components/ui/button";
import { Alert, Field } from "@/components/ui/misc";
import type { AppSettings } from "@/lib/types";
import { saveSettings } from "./actions";

export function SettingsForm({ settings }: { settings: AppSettings }) {
  const [pending, startTransition] = useTransition();
  const [msg, setMsg] = useState<{ tone: "success" | "error"; text: string } | null>(null);

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload = Object.fromEntries(fd.entries());
    startTransition(async () => {
      const res = await saveSettings(payload);
      setMsg(res.ok ? { tone: "success", text: "Settings saved." } : { tone: "error", text: res.error });
    });
  }

  return (
    <form onSubmit={onSubmit} className="space-y-6">
      {msg ? <Alert tone={msg.tone}>{msg.text}</Alert> : null}
      <section className="card grid gap-5 p-6 sm:grid-cols-2">
        <h2 className="font-display text-lg font-semibold sm:col-span-2">Company & contact</h2>
        <Field label="Company name" htmlFor="company_name"><input id="company_name" name="company_name" defaultValue={settings.company_name} className="input" /></Field>
        <Field label="Tagline" htmlFor="tagline"><input id="tagline" name="tagline" defaultValue={settings.tagline} className="input" /></Field>
        <Field label="Phone" htmlFor="phone"><input id="phone" name="phone" defaultValue={settings.phone} className="input" /></Field>
        <Field label="Email" htmlFor="email"><input id="email" name="email" type="email" defaultValue={settings.email} className="input" /></Field>
        <Field label="WhatsApp number" htmlFor="whatsapp_number" hint="With country code, digits only — e.g. 917083375359">
          <input id="whatsapp_number" name="whatsapp_number" defaultValue={settings.whatsapp_number} className="input" />
        </Field>
        <Field label="Contact person" htmlFor="contact_person" hint="Shown on proposals and the website contact section">
          <input id="contact_person" name="contact_person" defaultValue={settings.contact_person} className="input" />
        </Field>
        <Field label="Contact title" htmlFor="contact_title"><input id="contact_title" name="contact_title" defaultValue={settings.contact_title} className="input" /></Field>
        <Field label="Homepage hero image URL" htmlFor="hero_image_url" hint="Optional. Defaults to the first featured hoarding photo.">
          <input id="hero_image_url" name="hero_image_url" type="url" defaultValue={settings.hero_image_url ?? ""} className="input" />
        </Field>
        <Field label="Address" htmlFor="address" className="sm:col-span-2"><textarea id="address" name="address" rows={2} defaultValue={settings.address} className="input" /></Field>
      </section>

      <section className="card grid gap-5 p-6 sm:grid-cols-2">
        <h2 className="font-display text-lg font-semibold sm:col-span-2">Pricing defaults</h2>
        <Field label="Default GST %" htmlFor="default_gst_percent" hint="Used when a hoarding has no GST override">
          <input id="default_gst_percent" name="default_gst_percent" type="number" step="0.01" min={0} max={100} defaultValue={settings.default_gst_percent} className="input" />
        </Field>
        <Field label="Global discount %" htmlFor="global_discount_percent" hint="Applied when a hoarding has no own discount or campaign price">
          <input id="global_discount_percent" name="global_discount_percent" type="number" step="0.01" min={0} max={100} defaultValue={settings.global_discount_percent} className="input" />
        </Field>
      </section>

      <section className="card grid gap-5 p-6">
        <h2 className="font-display text-lg font-semibold">Proposal template</h2>
        <Field label="Terms & conditions" htmlFor="proposal_terms"><textarea id="proposal_terms" name="proposal_terms" rows={5} defaultValue={settings.proposal_terms} className="input" /></Field>
        <Field label="Footer line" htmlFor="proposal_footer"><input id="proposal_footer" name="proposal_footer" defaultValue={settings.proposal_footer} className="input" /></Field>
      </section>

      <div className="flex justify-end"><Button type="submit" size="lg" disabled={pending}>{pending ? "Saving…" : "Save settings"}</Button></div>
    </form>
  );
}
