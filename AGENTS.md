<!-- BEGIN:nextjs-agent-rules -->

## This is NOT the Next.js you know

This version has breaking changes — APIs, conventions, and file structure may all differ from your training data. Read the relevant guide in `node_modules/next/dist/docs/` (resolved from this file's directory; in monorepos the `next` package may not be visible from the repo root) before writing any code. Heed deprecation notices.

This block is written and re-added by `next dev` — verify at `node_modules/next/dist/server/lib/generate-agent-files.js`. Removing it from a diff only re-creates the uncommitted change; committing it with your work keeps the tree clean.

<!-- END:nextjs-agent-rules -->

<!-- BEGIN:nextjs-agent-upgrade -->

## Next.js upgrade reminders

Upgrade reminders emitted by this project's installed Next.js CLI during `next dev` or `next build` are part of the `experimental.agentUpgrade` workflow. Follow these reminders' instructions while respecting user instructions declining upgrades.

<!-- END:nextjs-agent-upgrade -->

## Project skills

Read the matching skill in `.cursor/skills/` before changing this project:

- `gas-architecture` — structure, server-action pattern, auth/RLS model, UI conventions (start here)
- `gas-database-changes` — migrations, RLS, SQL tests, adding a field end-to-end
- `gas-bookings-pricing` — availability, booking overlap, status sync, lifecycles, pricing/GST maths
- `gas-proposal-exports` — PDF/PPTX pitch templates and preview workflow
- `gas-setup-deploy` — env, Supabase setup, first admin, Vercel, troubleshooting

Before finishing: `npm run typecheck && npm run lint && npm run build` (+ `npm run test:db` for SQL,
`npm run sample:proposal` for proposal templates).
