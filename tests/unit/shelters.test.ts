import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { CartItem } from "@/components/public/enquiry-cart";
import { cartTotals, enquiryItemIds, isShelterItem } from "@/lib/cart";
import {
  effectivePanelStatus,
  isPackageAvailable,
  matchesShelterFilters,
  oneTimeCharges,
  packageArea,
  panelLabel,
  shelterCartItem,
  shelterCartItems,
  shelterDisplayFaces,
  summariseShelter,
} from "@/lib/shelters";
import type { ShelterPackage, ShelterPanel, ShelterWithDetails } from "@/lib/types";
import { busShelterSchema, enquirySchema, shelterPackageSchema, shelterPanelSchema } from "@/lib/validation";
import { buildEnquiryMessage } from "@/lib/whatsapp";

function panel(id: string, over: Partial<ShelterPanel> = {}): ShelterPanel {
  return {
    id,
    shelter_id: "s1",
    face: "front",
    label: "",
    width_ft: 10,
    height_ft: 4,
    area_sqft: 40,
    backlit: false,
    monthly_price: 15000,
    installation_charge: null,
    printing_charge: null,
    sold_individually: true,
    status: "available",
    sort_order: 0,
    archived_at: null,
    ...over,
  };
}

function pkg(id: string, panel_ids: string[], over: Partial<ShelterPackage> = {}): ShelterPackage {
  return {
    id,
    shelter_id: "s1",
    name: "Full shelter branding",
    kind: "full_branding",
    description: "",
    monthly_price: 28000,
    installation_charge: 3000,
    printing_charge: 2000,
    sort_order: 0,
    archived_at: null,
    panel_ids,
    ...over,
  };
}

function shelter(over: Partial<ShelterWithDetails> = {}): ShelterWithDetails {
  return {
    id: "s1",
    code: "GAS-BS-001",
    name: "Porvorim",
    description: "",
    city: "Goa",
    district: "North Goa",
    area: "Porvorim",
    road: "NH-66",
    address: "",
    landmarks: "",
    route_info: "",
    facing: "",
    visibility_notes: "",
    lat: null,
    lng: null,
    maps_url: null,
    illumination: "Non-lit",
    lighting_timings: "",
    front_width_ft: 10,
    front_height_ft: 4,
    side_width_ft: 4,
    side_height_ft: 6,
    back_width_ft: 10,
    back_height_ft: 4,
    monthly_price: 150000,
    other_charges: 2000,
    other_charges_note: "",
    additional_notes: "",
    permission_status: "not_recorded",
    permission_number: "",
    permission_expiry: null,
    permission_verified_at: null,
    permission_verified_by: null,
    status: "available",
    is_featured: false,
    is_published: true,
    archived_at: null,
    previous_codes: [],
    created_at: "",
    updated_at: "",
    shelter_panels: [
      panel("front", { installation_charge: 3000, printing_charge: 2000 }),
      panel("rear", { face: "rear", monthly_price: 12000, status: "booked", backlit: true }),
      panel("left", { face: "left", label: "Inner", width_ft: 4, height_ft: 6, area_sqft: 24, monthly_price: 8000, sold_individually: false }),
    ],
    shelter_packages: [pkg("full", ["front", "rear", "left"])],
    bus_shelter_photos: [],
    ...over,
  };
}

describe("shelter panel helpers", () => {
  it("labels panels by face, with an optional custom label", () => {
    assert.equal(panelLabel({ face: "front", label: "" }), "Front panel");
    assert.equal(panelLabel({ face: "left", label: " Inner " }), "Left-side panel – Inner");
  });

  it("adds installation and printing as one-time charges", () => {
    assert.equal(oneTimeCharges({ installation_charge: 3000, printing_charge: null }), 3000);
    assert.equal(oneTimeCharges({ installation_charge: null, printing_charge: null }), 0);
  });

  it("lets the shelter status override panel statuses", () => {
    assert.equal(effectivePanelStatus({ status: "available" }, { status: "booked" }), "booked");
    assert.equal(effectivePanelStatus({ status: "under_maintenance" }, { status: "available" }), "under_maintenance");
    assert.equal(effectivePanelStatus({ status: "inactive" }, { status: "available" }), "inactive");
  });
});

describe("packages", () => {
  const s = shelter();
  it("is available only when every included panel is available", () => {
    assert.equal(isPackageAvailable(s, s.shelter_packages[0], s.shelter_panels), false);
    assert.equal(isPackageAvailable(s, pkg("fl", ["front", "left"]), s.shelter_panels), true);
  });

  it("ignores archived panels in area and availability", () => {
    const panels = s.shelter_panels.map((p) => (p.id === "rear" ? { ...p, archived_at: "2026-12-01" } : p));
    assert.equal(packageArea(s.shelter_packages[0], panels), 64);
    assert.equal(isPackageAvailable(s, s.shelter_packages[0], panels), true);
  });

  it("is never available with no live panels", () => {
    assert.equal(isPackageAvailable(s, pkg("none", []), s.shelter_panels), false);
  });
});

describe("shelter package display", () => {
  it("lists front, side and back sizes and one package price", () => {
    const s = shelter();
    const faces = shelterDisplayFaces(s);
    assert.deepEqual(faces.map((f) => [f.key, f.width_ft, f.height_ft]), [
      ["front", 10, 4],
      ["side", 4, 6],
      ["back", 10, 4],
    ]);
    const sum = summariseShelter(s);
    assert.equal(sum.price, 150000);
    assert.equal(sum.area, 40 + 24 + 40);
    assert.equal(sum.status, "available");
  });

  it("omits faces without both dimensions", () => {
    const faces = shelterDisplayFaces(shelter({ side_width_ft: null, side_height_ft: null }));
    assert.deepEqual(faces.map((f) => f.key), ["front", "back"]);
  });

  it("uses the shelter status, not leftover panel availability", () => {
    assert.equal(summariseShelter(shelter({ status: "under_maintenance" })).status, "under_maintenance");
    assert.equal(summariseShelter(shelter({ monthly_price: 0 })).price, null);
  });

  it("filters by the single package price and availability", () => {
    const sum = summariseShelter(shelter());
    assert.equal(matchesShelterFilters(sum, { maxPrice: 150000 }), true);
    assert.equal(matchesShelterFilters(sum, { maxPrice: 100000 }), false);
    assert.equal(matchesShelterFilters({ ...sum, status: "under_maintenance" }, { availableOnly: true }), false);
  });
});

describe("shelterCartItems", () => {
  it("offers the whole bus stop as one enquiry line", () => {
    const items = shelterCartItems(shelter());
    assert.equal(items.length, 1);
    assert.equal(items[0].id, "s1");
    assert.equal(items[0].kind, "shelter");
    assert.equal(items[0].monthlyRate, 150000);
    assert.equal(items[0].oneTimeCharges, 2000);
    assert.equal(items[0].format, "Bus stop advertising");
    assert.equal(items[0].area_sqft, 104);
  });

  it("offers nothing for an inactive shelter", () => {
    assert.deepEqual(shelterCartItems(shelter({ status: "inactive" })), []);
  });
});

describe("mixed enquiry basket", () => {
  const hoarding: CartItem = { id: "h1", code: "GAS-NG-001", name: "Mopa", location: "Pernem", width_ft: 40, height_ft: 20, area_sqft: 800, monthlyRate: 100000 };
  const items = [hoarding, shelterCartItem(shelter())];

  it("treats items without a kind as hoardings (older saved baskets)", () => {
    assert.equal(isShelterItem(hoarding), false);
    assert.equal(isShelterItem(items[1]), true);
  });

  it("splits ids for submit_enquiry", () => {
    assert.deepEqual(enquiryItemIds(items), { hoarding_ids: ["h1"], shelter_ids: ["s1"], panel_ids: [], package_ids: [] });
  });

  it("totals hoardings and shelters separately and combined", () => {
    assert.deepEqual(cartTotals(items), {
      hoardingsMonthly: 100000,
      sheltersMonthly: 150000,
      monthly: 250000,
      oneTime: 2000,
      hoardingCount: 1,
      shelterCount: 1,
    });
  });

  it("describes shelter items in the WhatsApp message", () => {
    const text = buildEnquiryMessage({ sites: items });
    assert.match(text, /2\. GAS-BS-001 – Porvorim \(Bus stop advertising\)/);
    assert.match(text, /₹1,50,000\/month/);
  });
});

describe("shelter schemas", () => {
  const uuid = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;
  const base = {
    name: "Porvorim",
    district: "North Goa",
    lat: "",
    lng: "",
    maps_url: "",
    status: "available",
    monthly_price: "150000",
    front_width_ft: "10",
    front_height_ft: "4",
    side_width_ft: "",
    side_height_ft: "",
    back_width_ft: "10",
    back_height_ft: "4",
  };

  it("accepts an enquiry with only a bus stop", () => {
    const res = enquirySchema.safeParse({ company: "Acme", contact_name: "Asha", phone: "9876543210", email: "a@b.co", start_date: "", end_date: "", budget: "", shelter_ids: [uuid(1)] });
    assert.equal(res.success, true);
    assert.deepEqual(res.data?.hoarding_ids, []);
  });

  it("rejects an empty enquiry", () => {
    const res = enquirySchema.safeParse({ company: "Acme", contact_name: "Asha", phone: "9876543210", email: "a@b.co", start_date: "", end_date: "", budget: "" });
    assert.equal(res.success, false);
    assert.equal(res.error?.issues[0].message, "Select at least one advertising space");
  });

  it("requires both coordinates or neither on a shelter", () => {
    assert.equal(busShelterSchema.safeParse(base).success, true);
    const half = busShelterSchema.safeParse({ ...base, lat: "15.5" });
    assert.equal(half.success, false);
    assert.equal(busShelterSchema.safeParse({ ...base, status: "booked" }).success, false);
  });

  it("requires both width and height for a display face", () => {
    const half = busShelterSchema.safeParse({ ...base, front_height_ft: "" });
    assert.equal(half.success, false);
  });

  it("parses panel charges and blanks", () => {
    const res = shelterPanelSchema.parse({ face: "front", width_ft: "10", height_ft: "4", monthly_price: "15000", installation_charge: "", printing_charge: "2000", status: "available" });
    assert.equal(res.installation_charge, null);
    assert.equal(res.printing_charge, 2000);
    assert.equal(res.sold_individually, true);
  });

  it("needs at least two panels in a package", () => {
    const pkgBase = { name: "Full branding", kind: "full_branding", monthly_price: "28000" };
    assert.equal(shelterPackageSchema.safeParse({ ...pkgBase, panel_ids: [uuid(1)] }).success, false);
    assert.equal(shelterPackageSchema.safeParse({ ...pkgBase, panel_ids: [uuid(1), uuid(2)] }).success, true);
  });
});
