import assert from "node:assert/strict";
import { describe, it } from "node:test";
import type { CartItem } from "@/components/public/enquiry-cart";
import { bookingRowProblems, currentAndUpcoming } from "@/lib/bookings";
import { cartLinkLabel, syncCartItems } from "@/lib/cart";
import { formatSize, matchSummary } from "@/lib/format";
import { isNavActive } from "@/lib/nav";
import { buildEnquiryMessage, whatsappLink } from "@/lib/whatsapp";

describe("isNavActive (public header)", () => {
  it("highlights Home only on /", () => {
    assert.equal(isNavActive("/", "/", null), true);
    assert.equal(isNavActive("/", "/hoardings", null), false);
  });

  it("highlights Hoardings on the grid view and detail pages", () => {
    assert.equal(isNavActive("/hoardings", "/hoardings", null), true);
    assert.equal(isNavActive("/hoardings", "/hoardings", "grid"), true);
    assert.equal(isNavActive("/hoardings", "/hoardings/GAS-01", null), true);
  });

  it("highlights Map, not Hoardings, on ?view=map (regression)", () => {
    assert.equal(isNavActive("/hoardings?view=map", "/hoardings", "map"), true);
    assert.equal(isNavActive("/hoardings", "/hoardings", "map"), false);
    assert.equal(isNavActive("/hoardings?view=map", "/hoardings", null), false);
  });

  it("never highlights in-page anchors", () => {
    assert.equal(isNavActive("/#contact", "/", null), false);
  });
});

const item = (id: string, monthlyRate: number): CartItem => ({
  id,
  code: id.toUpperCase(),
  name: id,
  location: "Goa",
  width_ft: 10,
  height_ft: 20,
  area_sqft: 200,
  monthlyRate,
});

describe("syncCartItems", () => {
  it("refreshes stale prices saved in the browser", () => {
    const synced = syncCartItems([item("a", 0)], { a: item("a", 150000) });
    assert.equal(synced[0].monthlyRate, 150000);
  });

  it("drops sites that are no longer published and keeps order", () => {
    const synced = syncCartItems([item("b", 1), item("gone", 1), item("a", 1)], { a: item("a", 2), b: item("b", 3) });
    assert.deepEqual(synced.map((i) => i.id), ["b", "a"]);
  });
});

describe("cartLinkLabel", () => {
  it("gives the icon-only mobile link a readable name", () => {
    assert.equal(cartLinkLabel(0), "Enquiry");
    assert.equal(cartLinkLabel(1), "Enquiry, 1 advertising space selected");
    assert.equal(cartLinkLabel(3), "Enquiry, 3 advertising spaces selected");
  });
});

describe("matchSummary", () => {
  it("uses correct grammar for one result (regression: '1 site match')", () => {
    assert.equal(matchSummary(1), "1 site matches your filters");
    assert.equal(matchSummary(0), "0 sites match your filters");
    assert.equal(matchSummary(1200), "1,200 sites match your filters");
  });
});

describe("currentAndUpcoming (dashboard)", () => {
  const items = [
    { id: "past", start_date: "2026-11-01", end_date: "2026-11-30" },
    { id: "later", start_date: "2027-01-05", end_date: "2027-01-20" },
    { id: "running", start_date: "2026-12-08", end_date: "2026-12-11" },
  ];
  it("includes campaigns running today (regression: shown as 'No upcoming campaigns')", () => {
    assert.deepEqual(currentAndUpcoming(items, "2026-12-09").map((i) => i.id), ["running", "later"]);
  });
  it("respects the limit", () => {
    assert.equal(currentAndUpcoming(items, "2026-01-01", 1).length, 1);
  });
});

describe("bookingRowProblems (booking form)", () => {
  const windows = [{ hoarding_id: "h1", start_date: "2026-12-08", end_date: "2026-12-11" }];

  it("blocks submitting with no rows (regression)", () => {
    assert.equal(bookingRowProblems([], windows).incomplete, true);
  });

  it("flags an end date before the start date", () => {
    const res = bookingRowProblems([{ hoarding_id: "h2", start_date: "2026-12-10", end_date: "2026-12-01" }], windows);
    assert.equal(res.hasConflicts, true);
    assert.match(res.perRow[0][0], /End date/);
  });

  it("flags overlaps with existing bookings", () => {
    const res = bookingRowProblems([{ hoarding_id: "h1", start_date: "2026-12-10", end_date: "2026-12-20" }], windows);
    assert.match(res.perRow[0][0], /Already booked/);
  });

  it("flags the same hoarding twice with overlapping dates", () => {
    const res = bookingRowProblems(
      [
        { hoarding_id: "h2", start_date: "2027-01-01", end_date: "2027-01-10" },
        { hoarding_id: "h2", start_date: "2027-01-05", end_date: "2027-01-15" },
      ],
      windows,
    );
    assert.deepEqual(res.perRow, [["Overlaps row 2 for the same hoarding"], ["Overlaps row 1 for the same hoarding"]]);
  });

  it("accepts clean, complete rows", () => {
    const res = bookingRowProblems([{ hoarding_id: "h1", start_date: "2026-12-12", end_date: "2026-12-31" }], windows);
    assert.deepEqual(res, { perRow: [[]], incomplete: false, hasConflicts: false });
  });
});

describe("whatsapp helpers", () => {
  it("strips non-digits from the number and encodes the text", () => {
    assert.equal(whatsappLink("+91 70833-75359", "Hi there"), "https://wa.me/917083375359?text=Hi%20there");
  });

  it("lists every selected site in the enquiry message", () => {
    const text = buildEnquiryMessage({ enquiryCode: "ENQ-1", sites: [{ ...item("a", 1000) }, { ...item("b", 2000) }] });
    assert.match(text, /Enquiry ID: ENQ-1/);
    assert.match(text, /1\. A – a/);
    assert.match(text, /2\. B – b/);
    assert.ok(text.includes(formatSize(10, 20)));
  });
});
