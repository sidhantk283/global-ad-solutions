"use client";

import Image from "next/image";
import Link from "next/link";
import { useEffect, useRef, useState, useTransition } from "react";
import { CheckCircle2, MessageCircle, Trash2 } from "lucide-react";
import { useEnquiryCart, type CartItem } from "@/components/public/enquiry-cart";
import { PhotoPlaceholder } from "@/components/public/hoarding-card";
import { Button, ButtonLink, buttonClass } from "@/components/ui/button";
import { Alert, Field } from "@/components/ui/misc";
import { formatDateRange, formatINR, formatNumber, formatSize, todayISO } from "@/lib/format";
import { cartTotals, enquiryItemIds, isShelterItem } from "@/lib/cart";
import { campaignMonths } from "@/lib/pricing";
import { firstInvalidField } from "@/lib/validation";
import { buildEnquiryMessage, whatsappLink } from "@/lib/whatsapp";
import { submitEnquiry } from "./actions";

const FIELD_ORDER = ["company", "contact_name", "phone", "email", "start_date", "end_date", "budget", "requirements"] as const;

export function EnquiryForm({
  whatsappNumber,
  gstPercent,
  current,
}: {
  whatsappNumber: string;
  gstPercent: number;
  current: Record<string, CartItem>;
}) {
  const { items, loaded, remove, clear, sync } = useEnquiryCart();
  const [pending, startTransition] = useTransition();
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [formError, setFormError] = useState<string | null>(null);
  const [success, setSuccess] = useState<{ code: string; waText: string } | null>(null);
  const [dates, setDates] = useState({ start: "", end: "" });
  const formRef = useRef<HTMLFormElement>(null);
  const selectedRef = useRef<HTMLDivElement>(null);

  useEffect(() => {
    if (loaded) sync(current);
  }, [loaded, current, sync]);

  const invalid = (key: string) =>
    errors[key] ? { "aria-invalid": true as const, "aria-describedby": `${key}-error` } : {};

  function clearFieldError(e: React.FormEvent<HTMLFormElement>) {
    const name = (e.target as HTMLInputElement).name;
    if (!name || !errors[name]) return;
    setErrors((prev) => {
      const next = { ...prev };
      delete next[name];
      return next;
    });
  }

  const totals = cartTotals(items);
  const monthlyTotal = totals.monthly;
  const months = dates.start && dates.end && dates.end >= dates.start ? campaignMonths(dates.start, dates.end) : null;

  if (success) {
    return (
      <div className="card mx-auto max-w-xl p-10 text-center">
        <CheckCircle2 className="mx-auto size-12 text-emerald-600" />
        <h2 className="mt-4 font-display text-2xl font-semibold">Enquiry received</h2>
        <p className="mt-2 text-navy-600">Your enquiry ID is</p>
        <p className="mt-1 font-display text-3xl font-semibold tracking-wide text-gold-700">{success.code}</p>
        <p className="mt-4 text-sm text-navy-500">
          Our team will review availability and get back to you shortly. Your booking is confirmed only after our team approves it.
        </p>
        <div className="mt-8 flex flex-wrap justify-center gap-3">
          {whatsappNumber ? (
            <a href={whatsappLink(whatsappNumber, success.waText)} target="_blank" rel="noopener noreferrer" className={buttonClass("gold")}>
              <MessageCircle className="size-4" /> Continue on WhatsApp
            </a>
          ) : null}
          <ButtonLink href="/hoardings" variant="outline">Browse hoardings</ButtonLink>
          <ButtonLink href="/bus-shelter-advertising" variant="outline">Browse bus shelters</ButtonLink>
        </div>
      </div>
    );
  }

  function onSubmit(e: React.FormEvent<HTMLFormElement>) {
    e.preventDefault();
    const fd = new FormData(e.currentTarget);
    const payload = {
      company: String(fd.get("company") ?? ""),
      contact_name: String(fd.get("contact_name") ?? ""),
      phone: String(fd.get("phone") ?? ""),
      email: String(fd.get("email") ?? ""),
      start_date: String(fd.get("start_date") ?? ""),
      end_date: String(fd.get("end_date") ?? ""),
      budget: String(fd.get("budget") ?? ""),
      requirements: String(fd.get("requirements") ?? ""),
      website: String(fd.get("website") ?? ""),
      ...enquiryItemIds(items),
    };

    startTransition(async () => {
      setFormError(null);
      const res = await submitEnquiry(payload);
      if (!res.ok) {
        const fieldErrors = res.fieldErrors ?? {};
        setErrors(fieldErrors);
        setFormError(res.error);
        const first = firstInvalidField(fieldErrors, FIELD_ORDER);
        if (first) document.getElementById(first)?.focus();
        else if (fieldErrors.hoarding_ids) selectedRef.current?.scrollIntoView({ behavior: "smooth", block: "center" });
        else formRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
        return;
      }
      const waText = buildEnquiryMessage({
        enquiryCode: res.code,
        clientName: payload.contact_name,
        company: payload.company,
        startDate: payload.start_date || null,
        endDate: payload.end_date || null,
        sites: items,
      });
      clear();
      setSuccess({ code: res.code, waText });
    });
  }

  return (
    <form ref={formRef} onSubmit={onSubmit} onInput={clearFieldError} className="grid scroll-mt-24 gap-10 lg:grid-cols-[1.3fr_1fr]" noValidate>
      <div className="card space-y-5 p-6 sm:p-8">
        <h2 className="font-display text-xl font-semibold">Your details</h2>
        {formError ? <Alert tone="error">{formError}</Alert> : null}
        <div className="grid gap-5 sm:grid-cols-2">
          <Field label="Company / brand *" htmlFor="company" error={errors.company}>
            <input id="company" name="company" className="input" required autoComplete="organization" {...invalid("company")} />
          </Field>
          <Field label="Contact person *" htmlFor="contact_name" error={errors.contact_name}>
            <input id="contact_name" name="contact_name" className="input" required autoComplete="name" {...invalid("contact_name")} />
          </Field>
          <Field label="Mobile number *" htmlFor="phone" error={errors.phone}>
            <input id="phone" name="phone" type="tel" className="input" required autoComplete="tel" placeholder="+91" {...invalid("phone")} />
          </Field>
          <Field label="Email *" htmlFor="email" error={errors.email}>
            <input id="email" name="email" type="email" className="input" required autoComplete="email" {...invalid("email")} />
          </Field>
          <Field label="Campaign start" htmlFor="start_date" error={errors.start_date}>
            <input
              id="start_date"
              name="start_date"
              type="date"
              min={todayISO()}
              className="input"
              value={dates.start}
              onChange={(e) => setDates((d) => ({ ...d, start: e.target.value }))}
              {...invalid("start_date")}
            />
          </Field>
          <Field label="Campaign end" htmlFor="end_date" error={errors.end_date}>
            <input
              id="end_date"
              name="end_date"
              type="date"
              min={dates.start || todayISO()}
              className="input"
              value={dates.end}
              onChange={(e) => setDates((d) => ({ ...d, end: e.target.value }))}
              {...invalid("end_date")}
            />
          </Field>
          <Field label="Advertising budget (₹)" htmlFor="budget" error={errors.budget} className="sm:col-span-2">
            <input id="budget" name="budget" type="number" min={0} step={1000} className="input" placeholder="Total campaign budget" {...invalid("budget")} />
          </Field>
          <Field label="Special requirements" htmlFor="requirements" error={errors.requirements} className="sm:col-span-2">
            <textarea id="requirements" name="requirements" rows={4} className="input" placeholder="Target audience, lighting, printing, etc." {...invalid("requirements")} />
          </Field>
          <input type="text" name="website" tabIndex={-1} autoComplete="off" className="hidden" aria-hidden />
        </div>
      </div>

      <div className="lg:sticky lg:top-24 lg:self-start">
        <div ref={selectedRef} className="card p-6">
          <h2 className="font-display text-xl font-semibold">Selected advertising ({items.length})</h2>
          {errors.hoarding_ids ? <p className="mt-2 text-sm text-rose-600">{errors.hoarding_ids}</p> : null}
          {items.length === 0 ? (
            <div className="mt-6 text-sm text-navy-500">
              Nothing selected yet. Browse{" "}
              <Link href="/hoardings" className="font-semibold text-navy-900 underline">hoardings</Link> or{" "}
              <Link href="/bus-shelter-advertising" className="font-semibold text-navy-900 underline">bus shelters</Link> and use “Add to enquiry”.
            </div>
          ) : (
            <ul className="mt-5 divide-y divide-navy-50">
              {items.map((i) => (
                <li key={i.id} className="flex gap-3 py-3">
                  <div className="relative size-16 shrink-0 overflow-hidden rounded-lg bg-navy-100">
                    {i.photo ? <Image src={i.photo} alt={i.name} fill sizes="64px" className="object-cover" /> : <PhotoPlaceholder label={i.code} />}
                  </div>
                  <div className="min-w-0 flex-1 text-sm">
                    <p className="text-[11px] font-semibold text-gold-700">
                      {i.code} <span className="font-normal text-navy-400">· {isShelterItem(i) ? "Bus shelter" : "Hoarding"}</span>
                    </p>
                    <p className="truncate font-semibold">{i.name}</p>
                    {i.format ? <p className="text-xs font-medium text-navy-700">{i.format}</p> : null}
                    <p className="text-xs text-navy-500">
                      {[i.location, i.width_ft > 0 ? formatSize(i.width_ft, i.height_ft) : "", `${formatNumber(i.area_sqft)} sq.ft`].filter(Boolean).join(" · ")}
                    </p>
                    <p className="text-xs font-semibold text-navy-800">
                      {formatINR(i.monthlyRate)}/month
                      {i.oneTimeCharges ? <span className="font-normal text-navy-500"> + {formatINR(i.oneTimeCharges)} one-time</span> : null}
                    </p>
                  </div>
                  <button type="button" onClick={() => remove(i.id)} className="self-start p-1 text-navy-300 hover:text-rose-600" aria-label={`Remove ${i.code}`}>
                    <Trash2 className="size-4" />
                  </button>
                </li>
              ))}
            </ul>
          )}
          {items.length > 0 ? (
            <div className="mt-4 space-y-1 rounded-xl bg-navy-50 p-4 text-sm">
              {totals.hoardingCount && totals.shelterCount ? (
                <>
                  <div className="flex justify-between"><span className="text-navy-500">Hoardings ({totals.hoardingCount})</span><span>{formatINR(totals.hoardingsMonthly)}/month</span></div>
                  <div className="flex justify-between"><span className="text-navy-500">Bus shelters ({totals.shelterCount})</span><span>{formatINR(totals.sheltersMonthly)}/month</span></div>
                </>
              ) : null}
              <div className="flex justify-between"><span className="text-navy-500">Combined monthly rate</span><span className="font-semibold">{formatINR(monthlyTotal)}</span></div>
              {totals.oneTime ? (
                <div className="flex justify-between"><span className="text-navy-500">One-time installation & printing</span><span>{formatINR(totals.oneTime)}</span></div>
              ) : null}
              {months ? (
                <>
                  <div className="flex justify-between"><span className="text-navy-500">Campaign</span><span>{formatDateRange(dates.start, dates.end)}</span></div>
                  <div className="flex justify-between"><span className="text-navy-500">Estimated rental</span><span className="font-semibold">{formatINR(monthlyTotal * months)}</span></div>
                </>
              ) : null}
              <p className="pt-1 text-xs text-navy-400">
                Excludes {gstPercent}% GST{totals.hoardingCount ? " and hoarding printing & mounting" : ""}. Final quote shared by our team.
              </p>
            </div>
          ) : null}
          <Button type="submit" variant="gold" size="lg" className="mt-6 w-full" disabled={pending || items.length === 0}>
            {pending ? "Submitting…" : "Submit enquiry"}
          </Button>
        </div>
      </div>
    </form>
  );
}
