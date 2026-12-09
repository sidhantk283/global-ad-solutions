import "server-only";
import { MAP_TILE_URL } from "@/lib/env";
import { fetchImage, type ImageAsset } from "./assets";

const TILE = 256;
const tileCache = new Map<string, ImageAsset | null>();

export interface StaticMap {
  widthPx: number;
  heightPx: number;
  tiles: { col: number; row: number; image: ImageAsset | null }[];
  pins: { x: number; y: number; label: string }[];
}

function project(lat: number, lng: number, zoom: number) {
  const n = 2 ** zoom;
  const latRad = (lat * Math.PI) / 180;
  return {
    x: ((lng + 180) / 360) * n,
    y: ((1 - Math.log(Math.tan(latRad) + 1 / Math.cos(latRad)) / Math.PI) / 2) * n,
  };
}

async function loadTile(z: number, x: number, y: number) {
  const url = MAP_TILE_URL.replace("{s}", "a").replace("{z}", String(z)).replace("{x}", String(x)).replace("{y}", String(y));
  if (tileCache.has(url)) return tileCache.get(url)!;
  const image = await fetchImage(url, 6000);
  if (tileCache.size > 500) tileCache.clear();
  tileCache.set(url, image);
  return image;
}

/**
 * Builds a tile-aligned static map (cols × rows tiles) that fits every point,
 * for embedding in PDF/PPTX where interactive maps are impossible.
 */
export async function buildStaticMap(
  points: { lat: number; lng: number; label: string }[],
  { cols, rows, maxZoom = 15, minZoom = 7 }: { cols: number; rows: number; maxZoom?: number; minZoom?: number },
): Promise<StaticMap | null> {
  if (!points.length) return null;

  let zoom = minZoom;
  for (let z = maxZoom; z >= minZoom; z--) {
    const pts = points.map((p) => project(p.lat, p.lng, z));
    const w = Math.max(...pts.map((p) => p.x)) - Math.min(...pts.map((p) => p.x));
    const h = Math.max(...pts.map((p) => p.y)) - Math.min(...pts.map((p) => p.y));
    if (w <= cols - 1.2 && h <= rows - 1.2) {
      zoom = z;
      break;
    }
  }

  const projected = points.map((p) => ({ ...project(p.lat, p.lng, zoom), label: p.label }));
  const cx = (Math.max(...projected.map((p) => p.x)) + Math.min(...projected.map((p) => p.x))) / 2;
  const cy = (Math.max(...projected.map((p) => p.y)) + Math.min(...projected.map((p) => p.y))) / 2;
  const n = 2 ** zoom;
  const startX = Math.round(cx - cols / 2);
  const startY = Math.min(Math.max(Math.round(cy - rows / 2), 0), Math.max(n - rows, 0));

  const jobs: Promise<{ col: number; row: number; image: ImageAsset | null }>[] = [];
  for (let row = 0; row < rows; row++) {
    for (let col = 0; col < cols; col++) {
      const tx = (((startX + col) % n) + n) % n;
      jobs.push(loadTile(zoom, tx, startY + row).then((image) => ({ col, row, image })));
    }
  }

  return {
    widthPx: cols * TILE,
    heightPx: rows * TILE,
    tiles: await Promise.all(jobs),
    pins: projected.map((p) => ({ x: (p.x - startX) * TILE, y: (p.y - startY) * TILE, label: p.label })),
  };
}

export const TILE_SIZE = TILE;
