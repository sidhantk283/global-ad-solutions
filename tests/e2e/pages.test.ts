/**
 * Smoke tests against a running app: `npm run dev` (or `npm start`), then
 * `BASE_URL=http://localhost:3000 npm run test:e2e`. Skipped when BASE_URL is not set.
 */
import assert from "node:assert/strict";
import { describe, it } from "node:test";

const BASE_URL = process.env.BASE_URL?.replace(/\/$/, "");
const skip = BASE_URL ? false : "set BASE_URL to run page smoke tests";

async function page(path: string) {
  const res = await fetch(`${BASE_URL}${path}`, { redirect: "manual" });
  return { status: res.status, location: res.headers.get("location"), html: await res.text() };
}

describe("public pages", { skip }, () => {
  it("home page renders without ₹0 prices", async () => {
    const { status, html } = await page("/");
    assert.equal(status, 200);
    assert.ok(html.includes("Find the Perfect Advertising Location"));
    assert.ok(!/>₹0</.test(html), "no hoarding priced at ₹0");
  });

  it("catalogue grid renders with correct result wording", async () => {
    const { status, html } = await page("/hoardings");
    assert.equal(status, 200);
    assert.match(html, /\d[\d,]* sites? match(es)? your filters/);
    assert.ok(!html.includes("1 site match your"), "grammar regression");
  });

  it("map view highlights Map in the header", async () => {
    const { status, html } = await page("/hoardings?view=map");
    assert.equal(status, 200);
    const current = (html.match(/<a\b[^>]*aria-current="page"[^>]*>/g) ?? []).map((tag) => tag.match(/href="([^"]*)"/)?.[1]);
    assert.ok(current.length > 0, "a header link is marked current");
    assert.ok(current.every((href) => href === "/hoardings?view=map"), `current links: ${current.join(", ")}`);
  });

  it("enquiry page renders the form", async () => {
    const { status, html } = await page("/enquiry");
    assert.equal(status, 200);
    assert.ok(html.includes("Request your hoardings"));
    assert.match(html, /aria-label="Enquiry"/);
  });

  it("unknown hoarding returns 404", async () => {
    const { status } = await page("/hoardings/DOES-NOT-EXIST-999");
    assert.equal(status, 404);
  });

  it("robots.txt and sitemap.xml are served", async () => {
    assert.equal((await page("/robots.txt")).status, 200);
    assert.equal((await page("/sitemap.xml")).status, 200);
  });
});

describe("admin access", { skip }, () => {
  it("login page renders", async () => {
    const { status, html } = await page("/admin/login");
    assert.equal(status, 200);
    assert.ok(html.includes("Sign in"));
  });

  it("dashboard redirects signed-out visitors to login", async () => {
    const { status, location } = await page("/admin");
    assert.ok([302, 303, 307, 308].includes(status), `expected redirect, got ${status}`);
    assert.match(location ?? "", /\/admin\/login/);
  });

  it("admin API rejects signed-out requests", async () => {
    const { status } = await page("/api/admin/export/hoardings");
    assert.ok(status >= 300, `expected rejection, got ${status}`);
  });
});
