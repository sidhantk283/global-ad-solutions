import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { campaignDays, campaignMonths, effectiveMonthlyRate, estimateCampaign, gstPercent, hasDiscount, rangesOverlap } from "@/lib/pricing";

const settings = { default_gst_percent: 18, global_discount_percent: 0 };
const base = { monthly_price: 150000, discount_percent: null, campaign_price: null, gst_percent: null };

describe("effectiveMonthlyRate", () => {
  it("uses the list price when nothing overrides it", () => {
    assert.equal(effectiveMonthlyRate(base, settings), 150000);
  });

  it("uses a positive campaign price over list price and discounts", () => {
    assert.equal(effectiveMonthlyRate({ ...base, campaign_price: 99000, discount_percent: 50 }, settings), 99000);
  });

  it("treats a campaign price of 0 as not set (regression: site showed ₹0)", () => {
    assert.equal(effectiveMonthlyRate({ ...base, campaign_price: 0 }, settings), 150000);
    assert.equal(effectiveMonthlyRate({ ...base, campaign_price: 0, discount_percent: 10 }, settings), 135000);
  });

  it("applies the hoarding discount before the global discount", () => {
    assert.equal(effectiveMonthlyRate({ ...base, discount_percent: 10 }, { ...settings, global_discount_percent: 25 }), 135000);
    assert.equal(effectiveMonthlyRate(base, { ...settings, global_discount_percent: 25 }), 112500);
  });

  it("handles numeric strings from Postgres", () => {
    assert.equal(effectiveMonthlyRate({ ...base, monthly_price: "1000.50" as unknown as number }, settings), 1000.5);
  });
});

describe("hasDiscount", () => {
  it("is false for a zero campaign price", () => {
    assert.equal(hasDiscount({ ...base, campaign_price: 0 }, settings), false);
  });
  it("is true when the effective rate is below list price", () => {
    assert.equal(hasDiscount({ ...base, discount_percent: 5 }, settings), true);
  });
});

describe("gstPercent", () => {
  it("falls back to the default GST", () => {
    assert.equal(gstPercent({ gst_percent: null }, settings), 18);
    assert.equal(gstPercent({ gst_percent: 12 }, settings), 12);
  });
});

describe("campaign maths", () => {
  it("counts days inclusively", () => {
    assert.equal(campaignDays("2026-12-08", "2026-12-11"), 4);
    assert.equal(campaignDays("2026-12-08", "2026-12-08"), 1);
    assert.equal(campaignDays("2026-12-10", "2026-12-08"), 0);
  });

  it("bills pro-rata on a 30-day month", () => {
    assert.equal(campaignMonths("2026-01-01", "2026-01-30"), 1);
  });

  it("estimates subtotal, GST and total", () => {
    const e = estimateCampaign([{ monthlyRate: 30000, gstPercent: 18 }, { monthlyRate: 15000, gstPercent: 0 }], "2026-01-01", "2026-01-30");
    assert.deepEqual(e.amounts, [30000, 15000]);
    assert.equal(e.subtotal, 45000);
    assert.equal(e.gst, 5400);
    assert.equal(e.total, 50400);
  });
});

describe("rangesOverlap", () => {
  it("detects inclusive overlaps", () => {
    assert.equal(rangesOverlap("2026-01-01", "2026-01-10", "2026-01-10", "2026-01-20"), true);
    assert.equal(rangesOverlap("2026-01-01", "2026-01-09", "2026-01-10", "2026-01-20"), false);
  });
});
