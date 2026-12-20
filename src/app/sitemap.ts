import type { MetadataRoute } from "next";
import { connection } from "next/server";
import { listHoardings } from "@/lib/data/hoardings";
import { listSheltersOrEmpty } from "@/lib/data/shelters";
import { SITE_URL, isSupabaseConfigured } from "@/lib/env";

export default async function sitemap(): Promise<MetadataRoute.Sitemap> {
  await connection();
  const base: MetadataRoute.Sitemap = [
    { url: `${SITE_URL}/`, changeFrequency: "weekly", priority: 1 },
    { url: `${SITE_URL}/advertising-media`, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/hoardings`, changeFrequency: "daily", priority: 0.9 },
    { url: `${SITE_URL}/bus-shelter-advertising`, changeFrequency: "daily", priority: 0.9 },
  ];
  if (!isSupabaseConfigured) return base;
  const [hoardings, shelters] = await Promise.all([listHoardings().catch(() => []), listSheltersOrEmpty("sitemap")]);
  return [
    ...base,
    ...hoardings.map((h) => ({
      url: `${SITE_URL}/hoardings/${h.code}`,
      lastModified: h.updated_at,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
    ...shelters.map((s) => ({
      url: `${SITE_URL}/bus-shelter-advertising/${s.code}`,
      lastModified: s.updated_at,
      changeFrequency: "weekly" as const,
      priority: 0.8,
    })),
  ];
}
