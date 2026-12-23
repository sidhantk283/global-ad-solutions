import assert from "node:assert/strict";
import { describe, it } from "node:test";
import {
  attachmentDisposition,
  downloadErrorMessage,
  ensureDownloadFilename,
  fallbackDownloadFilename,
  filenameFromDisposition,
  hasFileSignature,
  isAppleTouchDevice,
  isErrorContentType,
  looksLikeDownload,
} from "@/lib/download";

describe("attachmentDisposition / filenameFromDisposition", () => {
  it("round-trips a plain ASCII filename", () => {
    const header = attachmentDisposition("prp-2026-00001-v1-acme.pdf");
    assert.match(header, /^attachment; filename="prp-2026-00001-v1-acme\.pdf"; filename\*=UTF-8''/);
    assert.equal(filenameFromDisposition(header), "prp-2026-00001-v1-acme.pdf");
  });

  it("keeps non-ASCII names via filename* with a safe ASCII fallback", () => {
    const header = attachmentDisposition("Café “Goa”.pdf");
    assert.match(header, /filename="Caf_ _Goa_\.pdf"/);
    assert.equal(filenameFromDisposition(header), "Café “Goa”.pdf");
  });

  it("parses legacy headers without filename*", () => {
    assert.equal(filenameFromDisposition('attachment; filename="gas-hoardings.csv"'), "gas-hoardings.csv");
    assert.equal(filenameFromDisposition(null), null);
  });

  it("adds the correct extension when the saved name is missing one", () => {
    assert.equal(ensureDownloadFilename("proposal", "application/pdf"), "proposal.pdf");
    assert.equal(ensureDownloadFilename("deck.pptx", "application/vnd.openxmlformats-officedocument.presentationml.presentation"), "deck.pptx");
    assert.equal(fallbackDownloadFilename("/api/admin/proposals/abc/pdf"), "abc.pdf");
    assert.equal(fallbackDownloadFilename("/api/admin/export/hoardings"), "goanads-hoardings.csv");
  });
});

describe("download error handling", () => {
  it("treats JSON and HTML responses as errors, not files", () => {
    assert.equal(isErrorContentType("application/json"), true);
    assert.equal(isErrorContentType("text/html; charset=utf-8"), true);
    assert.equal(isErrorContentType("application/pdf"), false);
    assert.equal(isErrorContentType("text/csv; charset=utf-8"), false);
  });

  it("explains an expired session instead of the raw error", () => {
    assert.match(downloadErrorMessage(401, "application/json", '{"error":"Unauthorised"}'), /session has expired/);
  });

  it("shows the server's message for failed renders", () => {
    const msg = downloadErrorMessage(500, "application/json", '{"error":"Could not generate the PDF. Reference ab12cd34."}');
    assert.equal(msg, "Could not generate the PDF. Reference ab12cd34.");
  });

  it("falls back to a generic message for HTML error pages", () => {
    assert.equal(downloadErrorMessage(500, "text/html", "<html>…</html>"), "Download failed (error 500). Please try again.");
    assert.match(downloadErrorMessage(504, "text/plain", ""), /too long/);
  });
});

describe("hasFileSignature", () => {
  const pad = (head: number[]) => Uint8Array.from([...head, ...new Array(2048).fill(0)]);

  it("accepts real PDF and PPTX headers", () => {
    assert.equal(hasFileSignature(pad([0x25, 0x50, 0x44, 0x46, 0x2d]), "pdf"), true);
    assert.equal(hasFileSignature(pad([0x50, 0x4b, 0x03, 0x04]), "pptx"), true);
  });

  it("rejects empty, tiny or mismatched files", () => {
    assert.equal(hasFileSignature(new Uint8Array(), "pdf"), false);
    assert.equal(hasFileSignature(Uint8Array.from([0x25, 0x50, 0x44, 0x46, 0x2d]), "pdf"), false);
    assert.equal(hasFileSignature(pad([0x7b, 0x22]), "pdf"), false);
    assert.equal(hasFileSignature(pad([0x25, 0x50, 0x44, 0x46, 0x2d]), "pptx"), false);
  });
});

describe("client download checks", () => {
  it("rejects JSON or HTML saved as a document", () => {
    assert.equal(looksLikeDownload(Uint8Array.from([0x7b, 0x22]), "application/pdf"), false);
    assert.equal(looksLikeDownload(Uint8Array.from([0x25, 0x50, 0x44, 0x46, 0x2d, 0x31]), "application/pdf"), true);
    assert.equal(looksLikeDownload(Uint8Array.from([0x50, 0x4b, 0x03, 0x04]), "application/vnd.openxmlformats-officedocument.presentationml.presentation"), true);
  });

  it("detects iPhone and iPad browsers that cannot use blob download links", () => {
    assert.equal(isAppleTouchDevice("Mozilla/5.0 (iPhone; CPU iPhone OS 17_0 like Mac OS X)", "iPhone", 5), true);
    assert.equal(isAppleTouchDevice("Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7)", "MacIntel", 5), true);
    assert.equal(isAppleTouchDevice("Mozilla/5.0 (Windows NT 10.0; Win64; x64)", "Win32", 0), false);
  });
});
