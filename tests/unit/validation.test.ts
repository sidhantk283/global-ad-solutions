import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { enquirySchema, fieldErrors, firstInvalidField, hoardingSchema } from "@/lib/validation";

const hoarding = {
  name: "Mopa",
  district: "North Goa",
  width_ft: "40",
  height_ft: "40",
  monthly_price: "150000",
  gst_percent: "",
  discount_percent: "",
  campaign_price: "",
  lat: "",
  lng: "",
  maps_url: "",
  status: "available",
};

describe("hoardingSchema", () => {
  it("stores a blank campaign price as null", () => {
    assert.equal(hoardingSchema.parse(hoarding).campaign_price, null);
  });

  it("stores a campaign price of 0 as null so the site is not shown as free", () => {
    assert.equal(hoardingSchema.parse({ ...hoarding, campaign_price: "0" }).campaign_price, null);
  });

  it("keeps a real campaign price", () => {
    assert.equal(hoardingSchema.parse({ ...hoarding, campaign_price: "90000" }).campaign_price, 90000);
  });

  it("rejects discounts above 100%", () => {
    assert.equal(hoardingSchema.safeParse({ ...hoarding, discount_percent: "120" }).success, false);
  });

  it("requires North Goa or South Goa as the district", () => {
    const res = hoardingSchema.safeParse({ ...hoarding, district: "Panjim" });
    assert.equal(res.success, false);
    assert.equal(res.error?.issues[0].message, "Select North Goa or South Goa");
    assert.equal(hoardingSchema.safeParse({ ...hoarding, district: "" }).success, false);
  });

  it("defaults the new Stage 2 fields and blanks optional ones", () => {
    const parsed = hoardingSchema.parse({ ...hoarding, other_charges: "0", permission_expiry: "" });
    assert.equal(parsed.permission_status, "not_recorded");
    assert.equal(parsed.permission_expiry, null);
    assert.equal(parsed.other_charges, null);
    assert.equal(parsed.lighting_timings, "");
    const minimal = hoardingSchema.parse(hoarding);
    assert.equal(minimal.permission_expiry, null);
    assert.equal(minimal.other_charges, null);
  });

  it("rejects unknown statuses, including the retired temporarily_unavailable", () => {
    assert.equal(hoardingSchema.safeParse({ ...hoarding, status: "temporarily_unavailable" }).success, false);
    assert.equal(hoardingSchema.safeParse({ ...hoarding, status: "reserved" }).success, true);
    assert.equal(hoardingSchema.safeParse({ ...hoarding, status: "inactive" }).success, true);
  });

  it("does not accept verification fields from the form", () => {
    const parsed = hoardingSchema.parse({ ...hoarding, permission_verified_at: "2026-01-01", archived_at: "2026-01-01" }) as Record<string, unknown>;
    assert.equal("permission_verified_at" in parsed, false);
    assert.equal("archived_at" in parsed, false);
  });
});

const enquiry = {
  company: "Acme",
  contact_name: "Riya",
  phone: "+91 98765 43210",
  email: "riya@example.com",
  start_date: "",
  end_date: "",
  budget: "",
  requirements: "",
  hoarding_ids: ["8b0c8a6e-3f7e-4a43-9b5e-2b8c7f5d9a10"],
};

describe("enquirySchema", () => {
  it("accepts a minimal valid enquiry", () => {
    assert.equal(enquirySchema.safeParse(enquiry).success, true);
  });

  it("reports every missing required field", () => {
    const res = enquirySchema.safeParse({ ...enquiry, company: "", contact_name: "", phone: "", email: "" });
    assert.equal(res.success, false);
    const errors = fieldErrors(res.error!);
    assert.deepEqual(Object.keys(errors).sort(), ["company", "contact_name", "email", "phone"]);
  });

  it("rejects an end date before the start date", () => {
    const res = enquirySchema.safeParse({ ...enquiry, start_date: "2026-12-10", end_date: "2026-12-01" });
    assert.equal(res.success, false);
    assert.ok(fieldErrors(res.error!).end_date);
  });

  it("requires at least one hoarding", () => {
    const res = enquirySchema.safeParse({ ...enquiry, hoarding_ids: [] });
    assert.ok(fieldErrors(res.error!).hoarding_ids);
  });
});

describe("firstInvalidField", () => {
  const order = ["company", "contact_name", "phone", "email"];
  it("returns the first errored field in on-screen order", () => {
    assert.equal(firstInvalidField({ email: "x", phone: "y" }, order), "phone");
  });
  it("returns null when only non-field errors exist", () => {
    assert.equal(firstInvalidField({ hoarding_ids: "x" }, order), null);
  });
});
