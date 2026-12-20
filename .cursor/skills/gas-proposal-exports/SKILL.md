---
name: gas-proposal-exports
description: How pitch proposals are rendered to PDF (React-PDF) and PowerPoint (PptxGenJS) in the Global Ad Solution platform, including static maps, photos, branding and preview workflow. Use when changing proposal/pitch layouts, slides, branding, fonts, pricing tables, or debugging PDF/PPTX downloads.
---

# Proposal PDF / PPTX exports

## Pipeline

```
GET /api/admin/proposals/[id]/[pdf|pptx]       (route.ts — getStaffSession or 401, maxDuration 60)
  → loadProposalBundle(id)      lib/proposal/data.ts    proposal + client + settings + sites + totals
  → prepareProposal(bundle)     lib/proposal/prepare.ts fetches photos & composes static maps (in parallel)
  → renderProposalPdf(p)        lib/proposal/pdf.tsx    → Buffer
    renderProposalPptx(p)       lib/proposal/pptx.ts    → Buffer
```

Both renderers take the same `PreparedProposal`, so content changes usually need editing **both** files.

The route wraps load/prepare/render in one `try`, checks the output signature (`hasFileSignature`: `%PDF-` / ZIP)
before sending, and on failure logs `proposal <format> export failed {ref, id, stage}` and returns JSON
`{ error, ref }` (status 500). Successful exports log `prepareMs`/`renderMs`. Vercel Hobby keeps runtime logs ~1 h:
`npx vercel logs --query 'requestPath:"/api/admin/proposals*"'`.

| Section | PDF (`<Page>` in `ProposalPdf`) | PPTX (`pptx.addSlide()`) |
| --- | --- | --- |
| Cover | black page + cover photo | `cover` slide |
| Overview | details + overview map (numbered pins) | `overview` slide |
| One per site | photo, specs, site map, rate | loop over `p.sites` |
| Pricing | table, totals, terms, contact | `pricing` slide (+ `contact` slide) |

## Constraints (learned the hard way)

- **No ₹ glyph** in built-in PDF fonts (Helvetica/Times). Use `formatINRPlain` (prints `INR 1,65,000`).
  To show ₹, register a TTF that contains it with `Font.register` and use that family everywhere.
- Hyphenation is disabled (`Font.registerHyphenationCallback`) so words don't split as "catch-ment".
- Images must be **JPEG or PNG** Buffers (`fetchImage` → `ImageAsset` with dimensions). WebP/SVG will fail;
  uploads are already converted to JPEG in the browser.
- Static maps are composed from OSM tiles (`buildStaticMap`, tile-aligned grid: overview 4×3, site 3×2).
  Keep the "© OpenStreetMap contributors" attribution. Tiles/photos that fail to load degrade to placeholders
  — never let one missing image fail the whole export.
- Brand colours are duplicated as constants at the top of `pdf.tsx` (`#0f1c33`) and `pptx.ts` (`0F1C33`, no `#`).
- PPTX uses `LAYOUT_WIDE` (13.33 × 7.5 in); coordinates are inches. Fonts: Georgia (headings), Calibri (body)
  so slides stay editable on client machines.
- Both libraries are `serverExternalPackages` in `next.config.ts`; do not import them from client components.
- Amounts come from `estimateCampaign` (see `gas-bookings-pricing`); never recompute totals inside templates.

## Preview workflow (always do this after template edits)

```bash
npm run sample:proposal     # writes tmp/sample-proposal.pdf and tmp/sample-proposal.pptx (needs internet)
```

The mock data lives in `scripts/render-sample-proposal.tsx` — add any new field there too. Open both files
(or rasterise PDF pages to PNG) and check: no overflow/clipping, long names wrap, totals match, map pins
sit on the right sites. Then `npm run build` to ensure the route still compiles.

## Common changes

- **Add a spec to site pages:** add a `<Detail label="…" value={…} />` in the PDF site page and a matching
  row in the PPTX site slide's spec table.
- **Change terms/contact text:** it comes from `app_settings` (Admin → Settings), not the templates.
- **Add a page/slide:** add a `<Page size="A4" orientation="landscape" style={s.page}>` with `<Footer>`, and a
  `pptx.addSlide()` with `addFooter(slide, …)` so numbering and branding stay consistent.
