# Sweet Tooth Progress

Last updated: 2026-08-19

This file is the living project handoff for the team. It reflects the current repo state after the latest pull and local changes, not the earlier scaffold-only baseline.

## Current Snapshot

The repo now contains a substantially complete bakery platform implementation rather than just a prototype. The current architecture is a monorepo with:

- Express + TypeScript API server in [artifacts/api-server/src/app.ts](artifacts/api-server/src/app.ts)
- Vite + React frontend in [artifacts/sweet-tooth/src/App.tsx](artifacts/sweet-tooth/src/App.tsx)
- Shared DB/schema packages under [lib/db](lib/db)
- Shared API client + OpenAPI generation packages under [lib](lib)

The project is primarily organized around the bakery workflow in the README: bakers publish a menu, buyers chat or order through a shared menu, and the bakery manages orders, payments, WhatsApp/Instagram interactions, and reporting from a dashboard. The implementation is already much closer to an integrated product than the earlier status note suggested.

## What Is Done

### Platform foundation

- Monorepo structure is established with shared libraries and multiple app surfaces.
- API server boots successfully, initializes the database, and mounts the main route tree from [artifacts/api-server/src/routes/index.ts](artifacts/api-server/src/routes/index.ts).
- Frontend route map includes public buyer pages and private dashboard pages, including login, onboarding, catalog, analytics, payments, khata, and agent hub.
- Shared DB schema and validation layers are present and wired into the application.

### Buyer marketplace and menu flow

- Public storefront pages exist for home, bakers, baker profile, cart, order lookup, and feedback.
- Shared menu route pattern is implemented with menu links and direct buyer access by baker.
- Guest checkout and order history flows are present in the front end and API.
- Buyer-facing order and receipt handling are included in the server routes.

### Baker dashboard

- Native baker auth flow is present, including login, register, onboarding, forgot password, and reset password.
- Authenticated dashboard pages exist for orders, catalog, analytics, settings, payments, customers, calendar, agent hub, guide, khata, and human inbox.
- Access rules distinguish owner/staff workflows in the dashboard navigation.
- Clerk support remains optional rather than required, and only loads when configured.

### Database and data model

- Core entities are present for bakers, products, orders, customers, reviews, cart items, conversations, messages, notifications, knowledge chunks, channel events, Meta connections, inventory ledger, workspace, and members.
- Schema generation and initialization logic are already in place in the API bootstrap layer.

### AI and channel integrations

- WhatsApp webhook handling exists with raw-body parsing, signature verification, duplicate protection, and chat processing.
- Instagram webhook handling is also implemented with signature validation and processing logic.
- Meta connect flow supports linking WhatsApp and Instagram accounts to a bakery.
- Chat agent, knowledge retrieval, menu scoping, and escalation logic are present.
- The repo includes integration hooks for Meta, Langfuse, and n8n-style workflow activation.

### Billing and admin workflow

- Manual first-party billing flow exists for bakery plan requests and activation.
- Admin routes and platform billing config are implemented for demo enrichment and plan activation.
- The system deliberately avoids a merchant payment gateway; instead it uses WhatsApp-based payment proof review and admin confirmation.

### Stability and hardening

- Secure CORS rules and security headers are configured in the API bootstrap.
- Public webhooks and restricted auth routes are separated by middleware logic.
- The product is described consistently in the README as a focused local-baker platform, not a Daraz-style marketplace.

## What Is Still Remaining

### Highest priority gaps

- Full end-to-end verification of the main user journeys is still needed in a live environment.
- Real production credentials for Meta / WhatsApp / Instagram still need to be validated against a live provider setup.
- The project documentation should be reconciled with the live implementation and any intentional departures from the original TRD/Supabase-first plan.

### Product gaps to finish or harden

- Buyer flows need broader smoke tests, especially from menu browsing to cart to checkout to feedback.
- WhatsApp and Instagram flows still need production validation with real provider tokens and message traffic.
- Dashboard flows should be smoke-tested against real data for orders, analytics, payments, and khata.
- Automated regression coverage is still lighter than the product complexity warrants.

### Likely future work

- Do one clean architecture/requirements alignment pass between docs and implementation.
- Add a single source of truth for required env vars and deploy steps.
- Finish QA for buyer, baker, admin, and channel workflows before treating the app as production-ready.

## Where To Start

If you are new to the repo, the best order is:

1. Read [README.md](README.md) for the product and setup model.
2. Inspect [artifacts/api-server/src/app.ts](artifacts/api-server/src/app.ts) and [artifacts/api-server/src/routes/index.ts](artifacts/api-server/src/routes/index.ts) to understand the backend entry points.
3. Inspect [artifacts/sweet-tooth/src/App.tsx](artifacts/sweet-tooth/src/App.tsx) to understand the front-end route map.
4. Inspect [lib/db/src/schema/index.ts](lib/db/src/schema/index.ts) and the schema folders under [lib/db/src/schema](lib/db/src/schema) to understand the domain model.
5. For AI/chat work, start with [artifacts/api-server/src/lib/chat-agent.ts](artifacts/api-server/src/lib/chat-agent.ts).
6. For channel integrations, start with [artifacts/api-server/src/routes/whatsapp.ts](artifacts/api-server/src/routes/whatsapp.ts), [artifacts/api-server/src/routes/instagram.ts](artifacts/api-server/src/routes/instagram.ts), and [artifacts/api-server/src/routes/meta-connect.ts](artifacts/api-server/src/routes/meta-connect.ts).

## Status Snapshot

- Product skeleton: complete
- Core app boot flow: complete
- Buyer menu + order flow: mostly complete
- Baker dashboard flow: mostly complete
- WhatsApp/Instagram integrations: implemented
- Admin billing flow: implemented
- Production validation: still required
- Architecture/documentation alignment: still required

## How To Update This File

- Add a short note when a major feature is completed.
- Move unfinished items from “Remaining” into “Done” only after live verification.
- Add blockers here when they affect multiple teammates.
- Keep this file brief, factual, and useful as a handoff document.

## Suggested Next Tasks

- Run a focused end-to-end smoke test for buyer menu → cart → order creation.
- Verify the WhatsApp and Instagram integrations against real credentials.
- Check the admin billing and demo bakery flow against live data.
- Align the docs and final product story with the actual implementation in the repo.
- Add a concise environment/deploy checklist for new teammates and future releases.
