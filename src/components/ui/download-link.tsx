"use client";

import { useState, type MouseEvent, type ReactNode } from "react";
import { Loader2, X } from "lucide-react";
import { buttonClass } from "@/components/ui/button";
import {
  downloadErrorMessage,
  ensureDownloadFilename,
  fallbackDownloadFilename,
  filenameFromDisposition,
  isAppleTouchDevice,
  isErrorContentType,
  looksLikeDownload,
} from "@/lib/download";

type Variant = Parameters<typeof buttonClass>[0];
type Size = Parameters<typeof buttonClass>[1];

/**
 * Downloads a file served by a route handler. The response is checked before saving so an error
 * (expired session, timeout, failed render) is shown to the user instead of being saved as a broken file.
 */
export function DownloadLink({
  href,
  variant = "outline",
  size = "md",
  className,
  children,
}: {
  href: string;
  variant?: Variant;
  size?: Size;
  className?: string;
  children: ReactNode;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  async function onClick(e: MouseEvent<HTMLAnchorElement>) {
    if (e.button !== 0 || e.metaKey || e.ctrlKey || e.shiftKey || e.altKey) return;
    e.preventDefault();
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      const res = await fetch(href, { cache: "no-store", credentials: "same-origin" });
      const type = res.headers.get("Content-Type");
      if (!res.ok || isErrorContentType(type)) {
        const body = await res.text().catch(() => "");
        throw new Error(downloadErrorMessage(res.status, type, body));
      }
      const buffer = await res.arrayBuffer();
      const bytes = new Uint8Array(buffer);
      if (!looksLikeDownload(bytes, type)) throw new Error("The server returned a damaged file. Please try again.");
      const filename = ensureDownloadFilename(
        filenameFromDisposition(res.headers.get("Content-Disposition")) ?? fallbackDownloadFilename(href),
        type,
        href,
      );
      const blob = new Blob([buffer], { type: type || "application/octet-stream" });
      await saveBlob(blob, filename);
    } catch (err) {
      setError(err instanceof TypeError ? "Network error — check your connection and try again." : (err as Error).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <span className="inline-flex flex-col items-stretch gap-2">
      <a href={href} onClick={onClick} aria-busy={busy} className={buttonClass(variant, size, className)}>
        {busy ? (
          <>
            <Loader2 className="size-4 animate-spin" /> Preparing…
          </>
        ) : (
          children
        )}
      </a>
      {error ? (
        <span role="alert" className="flex w-72 max-w-[calc(100vw-2rem)] items-start gap-2 rounded-lg border border-rose-200 bg-rose-50 p-3 text-left text-xs text-rose-800 shadow-lg">
          <span className="flex-1">{error}</span>
          <button type="button" onClick={() => setError(null)} aria-label="Dismiss" className="text-rose-500 hover:text-rose-800">
            <X className="size-3.5" />
          </button>
        </span>
      ) : null}
    </span>
  );
}

async function saveBlob(blob: Blob, filename: string) {
  const file = new File([blob], filename, { type: blob.type || "application/octet-stream" });
  const apple = isAppleTouchDevice(navigator.userAgent, navigator.platform, navigator.maxTouchPoints);

  // iOS ignores the download attribute on blob URLs after an async fetch, so open the file instead.
  if (apple) {
    if (navigator.canShare?.({ files: [file] })) {
      try {
        await navigator.share({ files: [file], title: filename });
        return;
      } catch (err) {
        if ((err as Error).name === "AbortError") return;
      }
    }
    const url = URL.createObjectURL(file);
    const opened = window.open(url, "_blank", "noopener");
    if (!opened) window.location.assign(url);
    setTimeout(() => URL.revokeObjectURL(url), 60_000);
    return;
  }

  const url = URL.createObjectURL(file);
  const a = document.createElement("a");
  if (!("download" in a)) {
    window.location.assign(url);
    return;
  }
  a.href = url;
  a.download = filename;
  a.rel = "noopener";
  document.body.appendChild(a);
  a.click();
  a.remove();
  // Revoking immediately cancels the save in some mobile browsers.
  setTimeout(() => URL.revokeObjectURL(url), 60_000);
}
