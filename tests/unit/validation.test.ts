import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { enquirySchema, fieldErrors, firstInvalidField, hoardingSchema } from "@/lib/validation";

const hoarding = {
  name: "Mopa",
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
