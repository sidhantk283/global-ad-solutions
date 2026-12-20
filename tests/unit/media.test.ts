import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { CartItem } from "@/components/public/enquiry-cart";
import { MAX_ENQUIRY_ITEMS, addCartItems } from "@/lib/cart";
import { matchesMediaFilters, parseMediaFilters, shelterListing, type MediaListing } from "@/lib/media";
import { isNavActive } from "@/lib/nav";
import type { ShelterPanel, ShelterWithDetails } from "@/lib/types";

function listing(over: Partial<MediaListing> = {}): MediaListing {
  return {
    category: "hoarding",
    id: "h1",
    code: "GAS-NG-001",
    name: "Mopa Airport Road",
    district: "North Goa",
    area: "Pernem",
    location: "Pernem, North Goa",
    searchText: "gas-ng-001 mopa airport road north goa pernem nh-66",
    href: "/hoardings/GAS-NG-001",
    price: 100000,
    minArea: 800,
    maxArea: 800,
    available: true,
    status: "available",
    lat: null,
    lng: null,
    selectable: [],
    ...over,
  };
}

describe("parseMediaFilters", () => {
  it("reads category, location, price, size and availability", () => {
    assert.deepEqual(
      parseMediaFilters({ category: "shelter", q: " mopa ", district: "North Goa", area: "Pernem", maxPrice: "20000", minArea: "10", maxArea: "", available: "1" }),
      { category: "shelter", q: "mopa", district: "North Goa", area: "Pernem", maxPrice: 20000, minArea: 10, maxArea: undefined, availableOnly: true },
    );
  });

  it("ignores unknown categories and bad numbers", () => {
    const f = parseMediaFilters({ category: "radio", maxPrice: "abc", minArea: "-5" });
    assert.equal(f.category, undefined);
    assert.equal(f.maxPrice, undefined);
    assert.equal(f.minArea, undefined);
  });
});

describe("matchesMediaFilters", () => {
  const shelter = listing({ category: "shelter", id: "s1", price: 12000, minArea: 24, maxArea: 40, searchText: "gas-bs-001 porvorim" });

  it("filters by category", () => {
    assert.equal(matchesMediaFilters(listing(), { category: "shelter" }), false);
    assert.equal(matchesMediaFilters(shelter, { category: "shelter" }), true);
  });

  it("filters by district, village and search text", () => {
    assert.equal(matchesMediaFilters(listing(), { district: "South Goa" }), false);
    assert.equal(matchesMediaFilters(listing(), { area: "Pernem" }), true);
    assert.equal(matchesMediaFilters(listing(), { q: "AIRPORT" }), true);
    assert.equal(matchesMediaFilters(listing(), { q: "margao" }), false);
  });

  it("uses a shelter's from-price and excludes spaces priced on request", () => {
    assert.equal(matchesMediaFilters(shelter, { maxPrice: 15000 }), true);
    assert.equal(matchesMediaFilters(listing(), { maxPrice: 15000 }), false);
    assert.equal(matchesMediaFilters(listing({ price: null }), { maxPrice: 15000 }), false);
  });

  it("matches a shelter when any panel fits the size range", () => {
    assert.equal(matchesMediaFilters(shelter, { minArea: 30 }), true);
    assert.equal(matchesMediaFilters(shelter, { minArea: 50 }), false);
    assert.equal(matchesMediaFilters(shelter, { maxArea: 30 }), true);
    assert.equal(matchesMediaFilters(shelter, { maxArea: 20 }), false);
    assert.equal(matchesMediaFilters(listing({ category: "shelter", minArea: 0, maxArea: 0 }), { maxArea: 100 }), false);
  });

  it("filters by availability", () => {
    assert.equal(matchesMediaFilters(listing({ available: false }), { availableOnly: true }), false);
  });
});

describe("shelterListing select-all items", () => {
  const panel = (id: string, over: Partial<ShelterPanel> = {}): ShelterPanel => ({
    id, shelter_id: "s1", face: "front", label: "", width_ft: 10, height_ft: 4, area_sqft: 40, backlit: false, monthly_price: 15000,
    installation_charge: null, printing_charge: null, sold_individually: true, status: "available", sort_order: 0, archived_at: null, ...over,
  });
  const shelter = {
    id: "s1", code: "GAS-BS-001", name: "Porvorim", district: "North Goa", area: "Porvorim", road: "", address: "", landmarks: "", route_info: "",
    lat: null, lng: null, status: "available", bus_shelter_photos: [], shelter_packages: [],
    shelter_panels: [
      panel("free"),
      panel("booked", { face: "rear", status: "booked" }),
      panel("package-only", { face: "left", sold_individually: false, area_sqft: 24 }),
      panel("off", { face: "right", status: "inactive", area_sqft: 99 }),
    ],
  } as unknown as ShelterWithDetails;

  it("adds only available panels that are sold individually", () => {
    const l = shelterListing(shelter);
    assert.deepEqual(l.selectable.map((i) => i.id), ["free"]);
    assert.equal(l.selectable[0].status, "available");
  });

  it("measures size from customer-visible panels only", () => {
    const l = shelterListing(shelter);
    assert.equal(l.minArea, 24);
    assert.equal(l.maxArea, 40);
  });

  it("offers nothing to select while the shelter is under maintenance", () => {
    assert.deepEqual(shelterListing({ ...shelter, status: "under_maintenance" }).selectable, []);
  });
});

describe("addCartItems", () => {
  const item = (id: string): CartItem => ({ id, code: id, name: id, location: "", width_ft: 1, height_ft: 1, area_sqft: 1, monthlyRate: 1 });

  it("skips items already selected", () => {
    assert.deepEqual(addCartItems([item("a")], [item("a"), item("b")]).map((i) => i.id), ["a", "b"]);
  });

  it("stops at the enquiry limit", () => {
    const full = Array.from({ length: MAX_ENQUIRY_ITEMS - 1 }, (_, i) => item(`x${i}`));
    const next = addCartItems(full, [item("y1"), item("y2")]);
    assert.equal(next.length, MAX_ENQUIRY_ITEMS);
    assert.equal(next.at(-1)?.id, "y1");
  });
});

describe("isNavActive (combined media links)", () => {
  it("separates the All media grid from the Map link", () => {
    assert.equal(isNavActive("/advertising-media", "/advertising-media", null), true);
    assert.equal(isNavActive("/advertising-media?view=map", "/advertising-media", null), false);
    assert.equal(isNavActive("/advertising-media?view=map", "/advertising-media", "map"), true);
    assert.equal(isNavActive("/advertising-media", "/advertising-media", "map"), false);
  });
});
