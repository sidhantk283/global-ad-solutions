/** Helpers shared by file-download route handlers and the client `DownloadLink`. */

/** `Content-Disposition` with an ASCII fallback plus RFC 5987 `filename*` for non-ASCII names. */
export function attachmentDisposition(filename: string) {
  const ascii = filename.replace(/[^\x20-\x7e]+/g, "_").replace(/["\\]/g, "_");
  return `attachment; filename="${ascii}"; filename*=UTF-8''${encodeURIComponent(filename)}`;
}

export function filenameFromDisposition(header: string | null): string | null {
  if (!header) return null;
  const star = /filename\*\s*=\s*(?:UTF-8|utf-8)''([^;]+)/.exec(header);
  if (star) {
    try {
      return decodeURIComponent(star[1].trim());
    } catch {
      // fall through to the plain filename
    }
  }
  const plain = /filename\s*=\s*"?([^";]+)"?/.exec(header);
  return plain ? plain[1].trim() : null;
}

const TYPE_EXTENSIONS: [RegExp, string][] = [
  [/application\/pdf/i, ".pdf"],
  [/presentationml|application\/vnd\.openxmlformats-officedocument\.presentationml\.presentation/i, ".pptx"],
  [/text\/csv/i, ".csv"],
];

export function extensionForContentType(type: string | null): string | null {
  if (!type) return null;
  return TYPE_EXTENSIONS.find(([pattern]) => pattern.test(type))?.[1] ?? null;
}

export function fallbackDownloadFilename(href: string) {
  const parts = href.split("?")[0].split("/").filter(Boolean);
  const last = parts.at(-1) ?? "download";
  if (last === "pdf" || last === "pptx") return `${parts.at(-2) ?? "proposal"}.${last}`;
  if (parts.includes("export")) return `goanads-${last}.csv`;
  return last.includes(".") ? last : `${last}.bin`;
}

/** Keep the server filename and make sure the extension matches the file type. */
export function ensureDownloadFilename(filename: string, contentType: string | null, href?: string) {
  const cleaned = filename.replace(/[/\\?%*:|"<>]/g, "_").trim() || (href ? fallbackDownloadFilename(href) : "download");
  const ext = extensionForContentType(contentType) ?? (href ? extensionFromName(fallbackDownloadFilename(href)) : null);
  if (ext && !cleaned.toLowerCase().endsWith(ext)) return `${cleaned.replace(/\.[a-z0-9]+$/i, "")}${ext}`;
  return cleaned;
}

function extensionFromName(name: string) {
  const match = /\.[a-z0-9]+$/i.exec(name);
  return match ? match[0].toLowerCase() : null;
}

/** JSON or HTML instead of a file means the server sent an error or a login page. */
export function isErrorContentType(type: string | null) {
  return !!type && /application\/json|text\/html/i.test(type);
}

export function downloadErrorMessage(status: number, type: string | null, body: string) {
  if (status === 401) return "Your session has expired. Please sign in again, then retry the download.";
  if (status === 403) return "You do not have permission to download this file.";
  if (status === 404) return "This document no longer exists.";
  if (status === 504) return "The file took too long to generate. Please try again in a moment.";
  if (type && /application\/json/i.test(type)) {
    try {
      const parsed = JSON.parse(body) as { error?: unknown };
      if (typeof parsed.error === "string" && parsed.error) return parsed.error;
    } catch {
      // not JSON after all
    }
  }
  return `Download failed (error ${status}). Please try again.`;
}

const SIGNATURES = {
  pdf: [0x25, 0x50, 0x44, 0x46, 0x2d], // %PDF-
  pptx: [0x50, 0x4b, 0x03, 0x04], // ZIP local file header
} as const;

/** Guards against sending an empty or truncated file. */
export function hasFileSignature(buf: Uint8Array, format: keyof typeof SIGNATURES) {
  const sig = SIGNATURES[format];
  return buf.length > 1024 && sig.every((byte, i) => buf[i] === byte);
}

/** Client-side check so a JSON/HTML error is never saved under a .pdf/.pptx/.csv name. */
export function looksLikeDownload(bytes: Uint8Array, contentType: string | null) {
  if (bytes.length === 0) return false;
  if (bytes[0] === 0x7b || bytes[0] === 0x3c) return false; // { or <
  if (contentType && /application\/pdf/i.test(contentType)) {
    return bytes.length >= 5 && SIGNATURES.pdf.every((byte, i) => bytes[i] === byte);
  }
  if (contentType && /presentationml/i.test(contentType)) {
    return bytes.length >= 4 && SIGNATURES.pptx.every((byte, i) => bytes[i] === byte);
  }
  return true;
}

export function isAppleTouchDevice(userAgent: string, platform: string, maxTouchPoints: number) {
  return /iPad|iPhone|iPod/.test(userAgent) || (platform === "MacIntel" && maxTouchPoints > 1);
}
