import "server-only";
import { SITE_URL } from "@/lib/env";

export interface ImageAsset {
  data: Buffer;
  format: "jpg" | "png";
  width: number;
  height: number;
}

// OpenStreetMap's tile policy requires an identifying User-Agent with a contact URL.
const USER_AGENT = `GoanAds-MediaPlans/1.0 (+${SITE_URL})`;

/** Reads pixel dimensions from PNG/JPEG headers (no extra dependency). */
export function imageDimensions(buf: Buffer): { format: "jpg" | "png"; width: number; height: number } | null {
  if (buf.length > 24 && buf.readUInt32BE(0) === 0x89504e47) {
    return { format: "png", width: buf.readUInt32BE(16), height: buf.readUInt32BE(20) };
  }
  if (buf.length > 4 && buf[0] === 0xff && buf[1] === 0xd8) {
    let offset = 2;
    while (offset + 9 < buf.length) {
      if (buf[offset] !== 0xff) {
        offset++;
        continue;
      }
      const marker = buf[offset + 1];
      const length = buf.readUInt16BE(offset + 2);
      const isSOF = marker >= 0xc0 && marker <= 0xcf && marker !== 0xc4 && marker !== 0xc8 && marker !== 0xcc;
      if (isSOF) return { format: "jpg", height: buf.readUInt16BE(offset + 5), width: buf.readUInt16BE(offset + 7) };
      offset += 2 + length;
    }
  }
  return null;
}

export async function fetchImage(url: string | undefined | null, timeoutMs = 8000): Promise<ImageAsset | null> {
  if (!url) return null;
  try {
    const res = await fetch(url, { headers: { "User-Agent": USER_AGENT }, signal: AbortSignal.timeout(timeoutMs) });
    if (!res.ok) return null;
    const data = Buffer.from(await res.arrayBuffer());
    const dims = imageDimensions(data);
    return dims ? { data, ...dims } : null;
  } catch {
    return null;
  }
}

/** Reads an image from the project's public/ folder (traced into the proposal route in next.config.ts). */
export async function loadPublicImage(relativePath: string): Promise<ImageAsset | null> {
  try {
    const { readFile } = await import("node:fs/promises");
    const { join } = await import("node:path");
    const data = await readFile(join(process.cwd(), "public", relativePath));
    const dims = imageDimensions(data);
    return dims ? { data, ...dims } : null;
  } catch {
    return null;
  }
}

export function toDataUri(asset: ImageAsset) {
  return `image/${asset.format === "jpg" ? "jpeg" : "png"};base64,${asset.data.toString("base64")}`;
}
