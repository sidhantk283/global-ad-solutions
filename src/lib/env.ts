export const SUPABASE_URL = process.env.NEXT_PUBLIC_SUPABASE_URL ?? "";
export const SUPABASE_ANON_KEY = process.env.NEXT_PUBLIC_SUPABASE_ANON_KEY ?? "";
export const SITE_URL = (process.env.NEXT_PUBLIC_SITE_URL ?? "http://localhost:3000").replace(/\/$/, "");
export const MAP_TILE_URL = process.env.NEXT_PUBLIC_MAP_TILE_URL ?? "https://tile.openstreetmap.org/{z}/{x}/{y}.png";
export const MAP_ATTRIBUTION = "&copy; OpenStreetMap contributors";

const PLACEHOLDER = /your-|placeholder|changeme|example\.com|xxxx/i;

/** True only when URL + anon key look real (rejects .env.example placeholders). */
export const isSupabaseConfigured = Boolean(
  SUPABASE_URL.startsWith("https://") &&
    SUPABASE_ANON_KEY.length > 20 &&
    !PLACEHOLDER.test(SUPABASE_URL) &&
    !PLACEHOLDER.test(SUPABASE_ANON_KEY),
);

export const PHOTO_BUCKET = "hoarding-photos";
