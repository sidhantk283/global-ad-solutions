import type { CartItem } from "@/components/public/enquiry-cart";
import type {
  BusShelter,
  HoardingStatus,
  PackageKind,
  PanelFace,
  ShelterPackage,
  ShelterPanel,
  ShelterPhotoView,
  ShelterWithDetails,
} from "@/lib/types";

export const PANEL_FACE_LABELS: Record<PanelFace, string> = {
  front: "Front panel",
  rear: "Rear panel",
  left: "Left-side panel",
  right: "Right-side panel",
  other: "Panel",
};

export const PACKAGE_KIND_LABELS: Record<PackageKind, string> = {
  full_branding: "Full shelter branding",
  multi_panel: "Multiple panels",
};

export const PHOTO_VIEW_LABELS: Record<ShelterPhotoView, string> = {
  front: "Front view",
  side: "Side view",
  back: "Back view",
  panel: "Panel close-up",
  night: "Night view",
  other: "Photo",
};

export function panelLabel(p: Pick<ShelterPanel, "face" | "label">) {
  const base = PANEL_FACE_LABELS[p.face];
  return p.label.trim() ? `${base} – ${p.label.trim()}` : base;
}

/** Installation + printing, charged once per campaign. */
export function oneTimeCharges(x: Pick<ShelterPanel, "installation_charge" | "printing_charge">) {
  return (x.installation_charge ?? 0) + (x.printing_charge ?? 0);
}

/** A panel's availability as customers see it: a shelter in maintenance or inactive overrides every panel. */
export function effectivePanelStatus(shelter: Pick<BusShelter, "status">, panel: Pick<ShelterPanel, "status">): HoardingStatus {
  if (shelter.status === "inactive") return "inactive";
  if (shelter.status === "under_maintenance" && panel.status !== "inactive") return "under_maintenance";
  return panel.status;
}

export function livePanels(s: Pick<ShelterWithDetails, "shelter_panels">) {
  return s.shelter_panels.filter((p) => !p.archived_at);
}

export function livePackages(s: Pick<ShelterWithDetails, "shelter_packages">) {
  return s.shelter_packages.filter((k) => !k.archived_at);
}

/** Panels in a package that still exist (archived panels drop out). */
export function packagePanels(pkg: Pick<ShelterPackage, "panel_ids">, panels: ShelterPanel[]) {
  return panels.filter((p) => !p.archived_at && pkg.panel_ids.includes(p.id));
}

/** A package is available only when it has panels and every one of them is available. */
export function isPackageAvailable(shelter: Pick<BusShelter, "status">, pkg: Pick<ShelterPackage, "panel_ids">, panels: ShelterPanel[]) {
  const included = packagePanels(pkg, panels);
  return included.length > 0 && included.every((p) => effectivePanelStatus(shelter, p) === "available");
}

export function packageArea(pkg: Pick<ShelterPackage, "panel_ids">, panels: ShelterPanel[]) {
  return packagePanels(pkg, panels).reduce((s, p) => s + p.area_sqft, 0);
}

export interface ShelterSummary {
  panelCount: number;
  availablePanels: number;
  /** Lowest monthly price among individually sold panels and packages. */
  fromPrice: number | null;
  backlit: boolean;
  /** One status for map pins and cards. */
  status: HoardingStatus;
}

/** Panels customers can see: not archived and not switched off. */
export function publicPanels(s: Pick<ShelterWithDetails, "shelter_panels">) {
  return livePanels(s).filter((p) => p.status !== "inactive");
}

export function summariseShelter(s: ShelterWithDetails): ShelterSummary {
  const panels = publicPanels(s);
  const statuses = panels.map((p) => effectivePanelStatus(s, p));
  const prices = [
    ...panels.filter((p) => p.sold_individually).map((p) => p.monthly_price),
    ...livePackages(s).filter((k) => packagePanels(k, livePanels(s)).length).map((k) => k.monthly_price),
  ];
  const availablePanels = statuses.filter((x) => x === "available").length;
  let status: HoardingStatus;
  if (s.status === "inactive") status = "inactive";
  else if (s.status === "under_maintenance") status = "under_maintenance";
  else if (availablePanels > 0) status = "available";
  else if (statuses.includes("reserved")) status = "reserved";
  else if (statuses.includes("booked")) status = "booked";
  else if (statuses.length) status = "under_maintenance";
  else status = "inactive";
  return {
    panelCount: panels.length,
    availablePanels,
    fromPrice: prices.length ? Math.min(...prices) : null,
    backlit: panels.some((p) => p.backlit),
    status,
  };
}

/** Price and availability filters, which depend on panels and so run after the database query. */
export function matchesShelterFilters(summary: ShelterSummary, f: { maxPrice?: number; availableOnly?: boolean }) {
  if (f.maxPrice != null && (summary.fromPrice == null || summary.fromPrice > f.maxPrice)) return false;
  if (f.availableOnly && summary.availablePanels === 0) return false;
  return true;
}

export function shelterLocation(s: Pick<BusShelter, "area" | "district" | "road">) {
  return [s.area, s.district].filter(Boolean).join(", ") || s.road || "Goa";
}

function coverPhoto(s: Pick<ShelterWithDetails, "bus_shelter_photos">, panelId?: string) {
  const photos = s.bus_shelter_photos ?? [];
  return (panelId ? photos.find((p) => p.panel_id === panelId) : undefined)?.url ?? photos[0]?.url;
}

export function shelterCoverPhoto(s: Pick<ShelterWithDetails, "bus_shelter_photos">) {
  return coverPhoto(s);
}

export function panelCartItem(s: ShelterWithDetails, panel: ShelterPanel): CartItem {
  return {
    id: panel.id,
    kind: "shelter_panel",
    code: s.code,
    name: s.name,
    format: panelLabel(panel),
    location: shelterLocation(s),
    width_ft: panel.width_ft,
    height_ft: panel.height_ft,
    area_sqft: panel.area_sqft,
    monthlyRate: panel.monthly_price,
    oneTimeCharges: oneTimeCharges(panel),
    status: effectivePanelStatus(s, panel),
    photo: coverPhoto(s, panel.id),
  };
}

export function packageCartItem(s: ShelterWithDetails, pkg: ShelterPackage): CartItem {
  const panels = livePanels(s);
  return {
    id: pkg.id,
    kind: "shelter_package",
    code: s.code,
    name: s.name,
    format: pkg.name,
    location: shelterLocation(s),
    width_ft: 0,
    height_ft: 0,
    area_sqft: packageArea(pkg, panels),
    monthlyRate: pkg.monthly_price,
    oneTimeCharges: oneTimeCharges(pkg),
    status: isPackageAvailable(s, pkg, panels) ? "available" : "partial",
    photo: coverPhoto(s),
  };
}

/** Everything in this shelter a customer can currently put in an enquiry. */
export function shelterCartItems(s: ShelterWithDetails): CartItem[] {
  if (s.status === "inactive") return [];
  return [
    ...publicPanels(s).filter((p) => p.sold_individually).map((p) => panelCartItem(s, p)),
    ...livePackages(s).filter((k) => packagePanels(k, livePanels(s)).length).map((k) => packageCartItem(s, k)),
  ];
}
