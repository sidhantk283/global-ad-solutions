import "server-only";
import { secondaryPhoto } from "@/lib/hoarding-view";
import { fetchImage, loadPublicImage, type ImageAsset } from "./assets";
import type { ProposalBundle, ProposalSite } from "./data";
import { buildStaticMap, type StaticMap } from "./static-map";

export interface PreparedSite extends ProposalSite {
  photo: ImageAsset | null;
  extraPhoto: ImageAsset | null;
  map: StaticMap | null;
}

export interface PreparedProposal extends Omit<ProposalBundle, "sites"> {
  sites: PreparedSite[];
  overviewMap: StaticMap | null;
  coverPhoto: ImageAsset | null;
  /** White + red wordmark for dark backgrounds. */
  logo: ImageAsset | null;
}

/** Downloads photos and map tiles once so the PDF and PPTX renderers stay synchronous. */
export async function prepareProposal(bundle: ProposalBundle): Promise<PreparedProposal> {
  const located = bundle.sites.filter((s) => s.hoarding.lat != null && s.hoarding.lng != null);

  const [overviewMap, sites, logo] = await Promise.all([
    buildStaticMap(
      located.map((s) => ({ lat: s.hoarding.lat!, lng: s.hoarding.lng!, label: String(s.index) })),
      { cols: 4, rows: 3, maxZoom: 14 },
    ),
    Promise.all(
      bundle.sites.map(async (s): Promise<PreparedSite> => {
        const photos = s.hoarding.hoarding_photos ?? [];
        const [photo, extraPhoto, map] = await Promise.all([
          fetchImage(photos[0]?.url),
          fetchImage(secondaryPhoto({ hoarding_photos: photos })),
          s.hoarding.lat != null && s.hoarding.lng != null
            ? buildStaticMap([{ lat: s.hoarding.lat, lng: s.hoarding.lng, label: String(s.index) }], { cols: 3, rows: 2, maxZoom: 15 })
            : Promise.resolve(null),
        ]);
        return { ...s, photo, extraPhoto, map };
      }),
    ),
    loadPublicImage("brand/logo-on-dark.png"),
  ]);

  return { ...bundle, sites, overviewMap, coverPhoto: sites.find((s) => s.photo)?.photo ?? null, logo };
}
