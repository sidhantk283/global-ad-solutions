"use client";

import { useState } from "react";
import { Copy, Mail, MessageCircle } from "lucide-react";
import { Button, buttonClass } from "@/components/ui/button";
import { whatsappLink } from "@/lib/whatsapp";

export function SharePanel({ text, phone, email, subject }: { text: string; phone: string; email: string; subject: string }) {
  const [copied, setCopied] = useState(false);
  const digits = phone.replace(/\D/g, "");
  const waNumber = digits.length === 10 ? `91${digits}` : digits;

  return (
    <section className="card space-y-4 p-6">
      <div>
        <h2 className="font-display text-lg font-semibold">Share with client</h2>
        <p className="text-xs text-navy-500">Download the PDF/PPT, then attach it to your WhatsApp or email message.</p>
      </div>
      <textarea readOnly rows={9} value={text} className="input font-mono text-xs" aria-label="Share message" />
      <div className="flex flex-wrap gap-2">
        <Button
          variant="outline"
          size="sm"
          onClick={async () => {
            await navigator.clipboard.writeText(text);
            setCopied(true);
            setTimeout(() => setCopied(false), 2000);
          }}
        >
          <Copy className="size-3.5" /> {copied ? "Copied" : "Copy text"}
        </Button>
        <a href={whatsappLink(waNumber, text)} target="_blank" rel="noopener noreferrer" className={buttonClass("outline", "sm")}>
          <MessageCircle className="size-3.5" /> WhatsApp
        </a>
        <a href={`mailto:${email}?subject=${encodeURIComponent(subject)}&body=${encodeURIComponent(text)}`} className={buttonClass("outline", "sm")}>
          <Mail className="size-3.5" /> Email
        </a>
      </div>
    </section>
  );
}
