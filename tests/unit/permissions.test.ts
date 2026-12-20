import assert from "node:assert/strict";
import { describe, it } from "node:test";
import { lightingLabel, secondaryPhoto, siteNotes } from "@/lib/hoarding-view";
import { isPermissionVerified, permissionState } from "@/lib/permissions";
import type { HoardingPhoto } from "@/lib/types";

const TODAY = "2026-12-20";
const base = { permission_status: "approved" as const, permission_number: "CCP/2026/7", permission_expiry: "2027-06-30", permission_verified_at: null };

describe("permissionState", () => {
  it("classifies by status and expiry", () => {
    assert.equal(permissionState({ ...base, permission_status: "not_recorded" }, TODAY), "missing");
    assert.equal(permissionState({ ...base, permission_status: "applied" }, TODAY), "applied");
    assert.equal(permissionState({ ...base, permission_status: "not_required" }, TODAY), "not_required");
    assert.equal(permissionState(base, TODAY), "valid");
    assert.equal(permissionState({ ...base, permission_expiry: null }, TODAY), "valid");
  });

  it("warns within 60 days and counts the expiry day as still valid", () => {
    assert.equal(permissionState({ ...base, permission_expiry: "2027-02-18" }, TODAY), "expiring");
    assert.equal(permissionState({ ...base, permission_expiry: "2027-02-19" }, TODAY), "valid");
    assert.equal(permissionState({ ...base, permission_expiry: TODAY }, TODAY), "expiring");
    assert.equal(permissionState({ ...base, permission_expiry: "2026-12-19" }, TODAY), "expired");
  });
});

describe("isPermissionVerified", () => {
  const verified = { ...base, permission_verified_at: "2026-12-01T10:00:00Z" };

  it("needs an admin verification", () => {
    assert.equal(isPermissionVerified(base, TODAY), false);
    assert.equal(isPermissionVerified(verified, TODAY), true);
  });

  it("is never shown for expired, unapproved or number-less permissions", () => {
    assert.equal(isPermissionVerified({ ...verified, permission_expiry: "2026-01-01" }, TODAY), false);
    assert.equal(isPermissionVerified({ ...verified, permission_status: "applied" }, TODAY), false);
    assert.equal(isPermissionVerified({ ...verified, permission_number: " " }, TODAY), false);
  });
});

describe("media plan helpers", () => {
  const photo = (id: string, kind: "day" | "night"): HoardingPhoto => ({ id, hoarding_id: "h", storage_path: "", url: id, caption: "", sort_order: 0, kind });

  it("prefers a night view as the second photo, never the cover", () => {
    assert.equal(secondaryPhoto({ hoarding_photos: [photo("a", "day"), photo("b", "day"), photo("c", "night")] }), "c");
    assert.equal(secondaryPhoto({ hoarding_photos: [photo("a", "night"), photo("b", "day")] }), "b");
    assert.equal(secondaryPhoto({ hoarding_photos: [photo("a", "day")] }), undefined);
  });

  it("joins lighting type and timings", () => {
    assert.equal(lightingLabel({ illumination: "Back-lit", lighting_timings: "6 pm – 11 pm" }), "Back-lit · 6 pm – 11 pm");
    assert.equal(lightingLabel({ illumination: "Non-lit", lighting_timings: "" }), "Non-lit");
  });

  it("lists traffic direction and other charges in site notes", () => {
    const notes = siteNotes({ facing: "Towards Mapusa", visibility_notes: "", landmarks: "", other_charges: 12000, other_charges_note: "printing" });
    assert.deepEqual(notes, ["Traffic direction: Towards Mapusa", "Other charges: Rs. 12,000 one-time (printing)"]);
  });
});
