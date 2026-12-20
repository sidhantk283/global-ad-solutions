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
  shelterCartItems,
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
    other_charges: null,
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

describe("summariseShelter", () => {
  it("counts free faces and finds the lowest sellable price", () => {
    const sum = summariseShelter(shelter());
    assert.equal(sum.panelCount, 3);
    assert.equal(sum.availablePanels, 2);
    // The package-only left panel (₹8,000) is not sold alone, so the lowest price is the rear panel.
    assert.equal(sum.fromPrice, 12000);
    assert.equal(sum.backlit, true);
    assert.equal(sum.status, "available");
  });

  it("hides inactive panels from customers", () => {
    const s = shelter();
    s.shelter_panels[0].status = "inactive";
    const sum = summariseShelter(s);
    assert.equal(sum.panelCount, 2);
    assert.equal(sum.availablePanels, 1);
  });

  it("reports booked or maintenance when nothing is free", () => {
    const booked = shelter({ shelter_panels: [panel("a", { status: "booked" })], shelter_packages: [] });
    assert.equal(summariseShelter(booked).status, "booked");
    assert.equal(summariseShelter(shelter({ status: "under_maintenance" })).status, "under_maintenance");
    assert.equal(summariseShelter(shelter({ shelter_panels: [], shelter_packages: [] })).fromPrice, null);
  });

  it("filters by price and free faces", () => {
    const sum = summariseShelter(shelter());
    assert.equal(matchesShelterFilters(sum, { maxPrice: 12000 }), true);
    assert.equal(matchesShelterFilters(sum, { maxPrice: 10000 }), false);
    assert.equal(matchesShelterFilters({ ...sum, availablePanels: 0 }, { availableOnly: true }), false);
  });
});

describe("shelterCartItems", () => {
  it("offers individually sold panels and packages, not package-only panels", () => {
    const items = shelterCartItems(shelter());
    assert.deepEqual(items.map((i) => [i.id, i.kind]), [
      ["front", "shelter_panel"],
      ["rear", "shelter_panel"],
      ["full", "shelter_package"],
    ]);
    const full = items[2];
    assert.equal(full.area_sqft, 104);
    assert.equal(full.width_ft, 0);
    assert.equal(full.oneTimeCharges, 5000);
    assert.equal(items[0].format, "Front panel");
  });

  it("offers nothing for an inactive shelter", () => {
    assert.deepEqual(shelterCartItems(shelter({ status: "inactive" })), []);
  });
});

describe("mixed enquiry basket", () => {
  const hoarding: CartItem = { id: "h1", code: "GAS-NG-001", name: "Mopa", location: "Pernem", width_ft: 40, height_ft: 20, area_sqft: 800, monthlyRate: 100000 };
  const items = [hoarding, ...shelterCartItems(shelter())];

  it("treats items without a kind as hoardings (older saved baskets)", () => {
    assert.equal(isShelterItem(hoarding), false);
    assert.equal(isShelterItem(items[1]), true);
  });

  it("splits ids for submit_enquiry", () => {
    assert.deepEqual(enquiryItemIds(items), { hoarding_ids: ["h1"], panel_ids: ["front", "rear"], package_ids: ["full"] });
  });

  it("totals hoardings and shelters separately and combined", () => {
    assert.deepEqual(cartTotals(items), {
      hoardingsMonthly: 100000,
      sheltersMonthly: 15000 + 12000 + 28000,
      monthly: 155000,
      oneTime: 5000 + 5000,
      hoardingCount: 1,
      shelterCount: 3,
    });
  });

  it("describes shelter items in the WhatsApp message", () => {
    const text = buildEnquiryMessage({ sites: items });
    assert.match(text, /2\. GAS-BS-001 – Porvorim \(Front panel\)/);
    assert.match(text, /104 sq\.ft/);
  });
});

describe("shelter schemas", () => {
  const uuid = (n: number) => `00000000-0000-4000-8000-00000000000${n}`;

  it("accepts an enquiry with only shelter spaces", () => {
    const res = enquirySchema.safeParse({ company: "Acme", contact_name: "Asha", phone: "9876543210", email: "a@b.co", start_date: "", end_date: "", budget: "", panel_ids: [uuid(1)] });
    assert.equal(res.success, true);
    assert.deepEqual(res.data?.hoarding_ids, []);
  });

  it("rejects an empty enquiry", () => {
    const res = enquirySchema.safeParse({ company: "Acme", contact_name: "Asha", phone: "9876543210", email: "a@b.co", start_date: "", end_date: "", budget: "" });
    assert.equal(res.success, false);
    assert.equal(res.error?.issues[0].message, "Select at least one advertising space");
  });

  it("requires both coordinates or neither on a shelter", () => {
    const base = { name: "Porvorim", district: "North Goa", lat: "", lng: "", maps_url: "", status: "available" };
    assert.equal(busShelterSchema.safeParse(base).success, true);
    const half = busShelterSchema.safeParse({ ...base, lat: "15.5" });
    assert.equal(half.success, false);
    assert.equal(busShelterSchema.safeParse({ ...base, status: "booked" }).success, false);
  });

  it("parses panel charges and blanks", () => {
    const res = shelterPanelSchema.parse({ face: "front", width_ft: "10", height_ft: "4", monthly_price: "15000", installation_charge: "", printing_charge: "2000", status: "available" });
    assert.equal(res.installation_charge, null);
    assert.equal(res.printing_charge, 2000);
    assert.equal(res.sold_individually, true);
  });

  it("needs at least two panels in a package", () => {
    const base = { name: "Full branding", kind: "full_branding", monthly_price: "28000" };
    assert.equal(shelterPackageSchema.safeParse({ ...base, panel_ids: [uuid(1)] }).success, false);
    assert.equal(shelterPackageSchema.safeParse({ ...base, panel_ids: [uuid(1), uuid(2)] }).success, true);
  });
});
