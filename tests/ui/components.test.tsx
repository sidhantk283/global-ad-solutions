import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { renderToStaticMarkup } from "react-dom/server";
import { CatalogueFilters } from "@/components/public/catalogue-filters";
import { EnquiryCartProvider } from "@/components/public/enquiry-cart";
import { HoardingCard } from "@/components/public/hoarding-card";
import { Alert, Field } from "@/components/ui/misc";
import type { AppSettings, HoardingWithPhotos } from "@/lib/types";

const settings: AppSettings = {
  id: 1,
  company_name: "Global Ad Solution",
  tagline: "",
  phone: "",
  email: "",
  address: "",
  whatsapp_number: "",
  contact_person: "",
  contact_title: "",
  hero_image_url: null,
  default_gst_percent: 18,
  global_discount_percent: 0,
  proposal_terms: "",
  proposal_footer: "",
};

const hoarding: HoardingWithPhotos = {
  id: "8b0c8a6e-3f7e-4a43-9b5e-2b8c7f5d9a10",
  code: "GAS-01",
  name: "Mopa",
  description: "",
  city: "Goa",
  district: "North Goa",
  area: "Dhargale",
  road: "NH-66",
  address: "",
  landmarks: "",
  visibility_notes: "",
  lat: 15.7,
  lng: 73.8,
  maps_url: null,
  width_ft: 40,
  height_ft: 40,
  area_sqft: 1600,
  illumination: "Non-lit",
  lighting_timings: "",
  facing: "",
  monthly_price: 150000,
  gst_percent: 18,
  discount_percent: 0,
  campaign_price: 0,
  other_charges: null,
  other_charges_note: "",
  additional_notes: "",
  permission_status: "not_recorded",
  permission_number: "",
  permission_expiry: null,
  permission_verified_at: null,
  permission_verified_by: null,
  status: "booked",
  is_featured: true,
  is_published: true,
  archived_at: null,
  previous_codes: [],
  created_at: "2026-12-01T00:00:00Z",
  updated_at: "2026-12-01T00:00:00Z",
  hoarding_photos: [],
};

const card = (h: HoardingWithPhotos) =>
  renderToStaticMarkup(
    <EnquiryCartProvider>
      <HoardingCard hoarding={h} settings={settings} />
    </EnquiryCartProvider>,
  );

describe("HoardingCard", () => {
  it("shows the list price, not ₹0, when campaign price is 0 (regression)", () => {
    const html = card(hoarding);
    assert.ok(html.includes("₹1,50,000"), "list price shown");
    assert.ok(!html.includes("₹0"), "no ₹0 price");
    assert.ok(!html.includes("line-through"), "no strike-through when there is no discount");
  });

  it("shows the discounted rate with the list price struck through", () => {
    const html = card({ ...hoarding, campaign_price: 120000 });
    assert.ok(html.includes("₹1,20,000"));
    assert.match(html, /line-through[^>]*>₹1,50,000/);
  });

  it("renders code, name, location, size and a placeholder when there are no photos", () => {
    const html = card(hoarding);
    for (const text of ["GAS-01", "Mopa", "Dhargale, North Goa", "40 × 40 ft", "1,600 sq.ft", "Booked", "Add to enquiry"]) {
      assert.ok(html.includes(text), `expected "${text}"`);
    }
    assert.ok(html.includes('href="/hoardings/GAS-01"'));
  });

  it("shows Verified only for an admin-verified, unexpired permission", () => {
    const approved = { ...hoarding, permission_status: "approved" as const, permission_number: "CCP/1", permission_expiry: "2099-01-01" };
    assert.ok(!card(approved).includes("Verified"), "approved but unverified");
    assert.ok(card({ ...approved, permission_verified_at: "2026-12-01T00:00:00Z" }).includes("Verified"));
    assert.ok(!card({ ...approved, permission_verified_at: "2026-12-01T00:00:00Z", permission_expiry: "2020-01-01" }).includes("Verified"), "expired");
  });
});

describe("Field", () => {
  it("links the error message to the input and announces it", () => {
    const html = renderToStaticMarkup(
      <Field label="Email *" htmlFor="email" error="Enter a valid email">
        <input id="email" />
      </Field>,
    );
    assert.match(html, /<label for="email"/);
    assert.match(html, /id="email-error" role="alert"[^>]*>Enter a valid email/);
  });

  it("shows the hint only when there is no error", () => {
    const withHint = renderToStaticMarkup(<Field label="GST" htmlFor="gst" hint="Blank = default"><input id="gst" /></Field>);
    assert.ok(withHint.includes("Blank = default"));
    const withError = renderToStaticMarkup(<Field label="GST" htmlFor="gst" hint="Blank = default" error="Bad"><input id="gst" /></Field>);
    assert.ok(!withError.includes("Blank = default"));
  });
});

describe("Alert", () => {
  it("uses the error tone styles", () => {
    assert.match(renderToStaticMarkup(<Alert tone="error">Oops</Alert>), /bg-rose-50[^>]*>Oops/);
  });
});

describe("CatalogueFilters", () => {
  const html = renderToStaticMarkup(
    <CatalogueFilters filters={{ district: "North Goa", minPrice: 5000 }} districts={["North Goa", "South Goa"]} roads={["NH-66"]} view="map" />,
  );

  it("keeps the current view when filtering and resetting", () => {
    assert.match(html, /<input type="hidden" name="view" value="map"/);
    assert.ok(html.includes('href="/hoardings?view=map"'));
  });

  it("pre-fills the active filters", () => {
    assert.match(html, /<option value="North Goa" selected="">/);
    assert.match(html, /name="minPrice"[^>]*value="5000"/);
  });

  it("uses a two-column grid on mobile so results are reachable (regression)", () => {
    assert.match(html, /class="card grid grid-cols-2 /);
  });

  it("offers Reserved but never Inactive to the public", () => {
    assert.match(html, /<option value="reserved">Reserved/);
    assert.ok(!html.includes('value="inactive"'));
  });
});
