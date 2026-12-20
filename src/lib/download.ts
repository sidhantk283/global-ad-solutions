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
