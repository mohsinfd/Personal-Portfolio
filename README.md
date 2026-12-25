# SkinSherpa India

SkinSherpa India is a trust-first CS2 skin advisory and verified direct P2P deal-room app for Indian users.

V1 is intentionally non-custodial:

- SkinSherpa does not hold skins.
- SkinSherpa does not hold buyer money.
- SkinSherpa does not route seller payouts.
- SkinSherpa does not operate a wallet or escrow flow.
- Users authenticate with Steam OpenID only.
- Users are never asked for Steam passwords, Steam Guard codes, Steam API keys, QR login, or recovery codes.

## Current MVP

- Next.js App Router + TypeScript + Tailwind CSS
- Prisma PostgreSQL schema and seed path
- Steam OpenID login start/callback routes
- Public CS2 Steam inventory fetch for `appid=730`, `contextid=2`
- Seller setup and inventory-to-listing flow
- Persisted exact-asset ownership checks with 24-hour listing expiry and 30-minute deal/payment gates
- Signed-in buyer/seller dashboard for deals, alerts, listings, and limits
- Skin Check 2.0 with exact item/seller evidence, observation-backed INR pricing, buyer-goal risk, and no-data handling
- Seller trust score and deal safety score
- Verified buyer marketplace with evidence filters, persistent shortlist, and three-item comparison
- Guarded buyer-seller INR offers with bounded expiry, counters, immutable history, and negotiated-price deal conversion
- Atomic exact-asset deal reservations with conflicting-offer closure, pre-payment expiry, and hourly reconciliation
- Observation-based INR fair-value engine with freshness, reliability, liquidity, source-diversity, and outlier checks
- Daily Skinport and CSFloat market ingestion with ECB currency conversion, partial-failure isolation, atomic listing repricing, and 180-day observation retention
- Verified listing pages
- Direct UPI deal room with mandatory risk acknowledgement
- Trade Protection state and finalization guard after `trade_accepted_at + 8 days`
- Daily Trade Protection reminder cron for expiring/finalizable deal rooms
- Dispute evidence panel with admin review and resolution outcomes
- Admin moderation console with audit-log pattern, queue search/focus controls, and CSV exports
- Operational alerts with buyer/seller/admin scoped inboxes
- Provider-neutral notification delivery outbox with status tracking
- High-value concierge request flow plus representative trade session rooms
- Escrow-ready provider interface disabled by `ENABLE_PARTNER_ESCROW=false`

## Local Setup

With Docker Desktop:

```bash
npm install
npm run db:setup
npm run dev:real
```

Without Docker, point `DATABASE_URL` in `.env` at an existing Postgres database, then run:

```bash
npm install
npm run db:setup:external
npm run dev
```

Open:

```txt
http://localhost:3000
```

Seller setup:

```txt
http://localhost:3000/seller/setup
```

Signed-in dashboard:

```txt
http://localhost:3000/dashboard
```

## Environment

Copy `.env.example` into `.env` and set production-safe values before deploying:

```env
DATABASE_URL="postgresql://postgres:postgres@localhost:5432/skinsherpa?schema=public"
APP_RUNTIME_MODE="local-demo"
USE_DEMO_STORE=false
ENABLE_PARTNER_ESCROW=false
ENABLE_MANUAL_ESCROW_CONSULTATION=true
APP_URL="http://localhost:3000"
APP_SESSION_SECRET="replace-with-32-plus-random-bytes-before-production"
SELLER_DATA_ENCRYPTION_KEY="replace-with-32-byte-base64-or-64-character-hex"
ENABLE_DEMO_STEAM_LOGIN=true
ENABLE_DEMO_ADMIN_LOGIN=true
ADMIN_STEAM_IDS="76561199000000003"
PRIVATE_EVIDENCE_STORAGE="local"
PRIVATE_EVIDENCE_DIR=".skinsherpa/evidence"
# For hosted production evidence:
# PRIVATE_EVIDENCE_STORAGE="vercel-blob"
# BLOB_READ_WRITE_TOKEN="vercel_blob_rw_..."
CRON_SECRET="replace-with-random-cron-bearer-token"
```

For production:

- Use a real PostgreSQL connection string.
- Keep `USE_DEMO_STORE=false` when a real `DATABASE_URL` is configured. Set it to `true` only for local fallback demos.
- Set `APP_URL` to the deployed domain.
- Set a long random `APP_SESSION_SECRET`.
- Set `APP_RUNTIME_MODE=production` and a 32-byte `SELLER_DATA_ENCRYPTION_KEY`; seller UPI declarations use AES-256-GCM at rest.
- Set `CRON_SECRET` to a random bearer token before enabling scheduled jobs.
- Disable `ENABLE_DEMO_STEAM_LOGIN` unless explicitly needed for a staging demo.
- Disable `ENABLE_DEMO_ADMIN_LOGIN` in production and put real admin SteamID64 values in `ADMIN_STEAM_IDS`.

## Admin Access

Admin pages and admin server actions require an admin Steam session.

- Real Steam logins are promoted to admin only when their SteamID64 appears in `ADMIN_STEAM_IDS`.
- Local development can use `/api/auth/admin/demo` while `ENABLE_DEMO_ADMIN_LOGIN=true`.
- Seller demo login remains seller-only and cannot run moderation actions.

## Private Evidence Storage

Payment proof storage supports local development and managed hosted modes:

- `PRIVATE_EVIDENCE_STORAGE=mock` stores metadata only.
- `PRIVATE_EVIDENCE_STORAGE=local` writes private evidence files under `PRIVATE_EVIDENCE_DIR`.
- `PRIVATE_EVIDENCE_STORAGE=vercel-blob` writes proof files to a private Vercel Blob store using `BLOB_READ_WRITE_TOKEN` or a linked `BLOB_STORE_ID` integration.

The local evidence directory is gitignored. Admin sessions open local/mock/blob proof files through the admin-gated `/api/private-evidence?key=...` proxy; non-admin requests are rejected. Use the Vercel Blob mode for serverless production so evidence survives deployments and instance replacement.

## Real vs Demo Logic

The app now uses a repository layer:

- With `DATABASE_URL` present and `USE_DEMO_STORE` not set to `true`, listings, sellers, deal rooms, evidence rows, disputes, and admin audit logs are read from and written to PostgreSQL through Prisma.
- Without `DATABASE_URL`, the app falls back to the in-memory demo store so local builds and screenshots still work.
- Steam OpenID login is real; the demo login route is explicitly gated by `ENABLE_DEMO_STEAM_LOGIN`.
- Public Steam CS2 inventory fetching is real for real SteamID64 sessions. The seeded demo SteamID64 intentionally returns seeded mock inventory.

Still mocked or placeholder-backed:

- The provider-neutral fair-value engine ingests Skinport median/reference prices and CSFloat listing floors as independently labeled cash-market observations. EUR and USD values are converted with ECB reference rates; a third reliable source is still required for the engine's high-confidence tier.
- Payment proof upload validates structured fields and stores private evidence metadata through the storage interface; hosted deployments can use private Vercel Blob storage.
- Sellers can declare or update a UPI ID from seller setup. Database mode stores the full VPA encrypted and exposes only its mask outside authorized deal payment reveal; declaration is not bank verification.
- Steam trade acceptance/rollback monitoring is modeled by app state, not yet confirmed by Steam trade-history APIs.
- Partner escrow remains disabled behind `ENABLE_PARTNER_ESCROW=false`.

## High-Value Concierge

High-value items can request representative-assisted trade consultation through `/concierge` or directly from a listing page.

- The request captures item, estimated value, requester role, contact, Steam profile, notes, listing ID, and seller ID when available.
- Admins review requests from `/admin`, update status, and leave representative notes.
- A request cannot be accepted until ops completes the representative checklist: identity, asset, limits, payment route, release sequence, and custody scope.
- Accepted requests automatically open a representative session at `/concierge/session/[id]`.
- Session rooms track payment route, release plan, representative checklist, execution readiness, completion/cancellation, and audit logs.
- The flow is intentionally an ops workflow first. Any actual manual escrow/custody process should be approved operationally and legally before a representative holds funds or skins.

## Payment Proof Validation

New deal rooms require independent buyer and seller terms confirmation. Each confirmation records the actor, asset and agreed INR amount in a separate deal event. The first confirmation keeps the room in CREATED without extending its reservation; payment risk acceptance unlocks only after both confirmations. PostgreSQL confirmations use the existing deal row lock. Previously advanced rooms retain their original history and are not retroactively recorded as independently confirmed.

Direct UPI proof is treated as evidence, not settlement truth.

SkinSherpa validates:

- UTR/RRN format and normalization.
- Paid INR amount equals the deal price.
- Proof file exists, is under 8 MB, and is JPG, PNG, WebP, or PDF.
- Proof file magic bytes match the declared JPG, PNG, WebP, or PDF MIME type.
- Proof files are fingerprinted with SHA-256 so reused screenshots/PDFs can be blocked across deals.
- Optional payer UPI ID has a valid VPA shape.
- The same UTR/RRN is not reused across other SkinSherpa deals.
- Sellers can reject bad proof with a reason; the deal enters a distinct `PAYMENT_PROOF_REJECTED` state and retains both the exact-asset reservation and rejected evidence because money may already have moved.
- Each proof upload creates a review record. Pending seller reviews appear in `/admin`; seller confirmation or rejection closes the review with status and notes.

SkinSherpa does not yet validate:

- Whether the seller's bank account actually received the funds.
- Whether the UPI payer name matches a bank-confirmed identity.
- Whether a screenshot has been edited or spoofed beyond basic metadata capture.

Settlement is currently confirmed by the seller action in the deal room. A production-grade path should add either payment-provider callbacks, bank-statement reconciliation, or a verified escrow/collect flow.

## Dispute Resolution

Disputes pause a deal room and block finalization until an admin closes the case from `/admin`.

- Admins can mark a dispute under review with a required note.
- Resolution outcomes are: resume deal, cancel no-fault, cancel buyer fault, or cancel seller fault.
- Seller-fault resolution cancels the deal, increments the seller dispute count, reduces trust, removes clean-history badging, adds a dispute strike, and freezes the active listing.
- Every review and resolution writes a deal event plus an audit log.

## Operational Alerts

SkinSherpa creates operational alerts for payment-proof review, proof rejection, disputes, Trade Protection monitoring, high-value consultation requests, and representative trade sessions.

- `/notifications` is scoped to the signed-in Steam session: admins see all open alerts, sellers and buyers see only alerts targeted to their user or role.
- `/admin` shows open operational alerts alongside dispute and moderation queues.
- Every alert gets delivery outbox rows. In-app delivery is marked sent immediately; external email, WhatsApp, and Telegram rows are tracked as skipped until verified destinations and providers are configured.
- The outbox stores channel, destination, status, attempt count, last error, next retry time, and sent time so provider integrations can be added without changing alert creation logic.
- `/api/cron/trade-protection-reminders` is scheduled daily in `vercel.json` at 03:00 UTC (08:30 IST). It requires `Authorization: Bearer $CRON_SECRET` in production and creates idempotent buyer/seller/admin reminders for protection windows that are within 24 hours of expiry or ready to finalize.
- `/api/cron/price-observations` runs daily at 02:30 UTC, prioritizes active listing names, then fills remaining capacity with requested Skin Check coverage, and requires the same cron bearer token. Skinport and CSFloat are fetched independently, so one provider failure produces a persisted `PARTIAL` run instead of discarding healthy observations. Repeated same-price observations within four hours are skipped, affected listing ranges are refreshed in the observation transaction, and observations older than 180 days are removed.
- `/api/cron/listing-ownership-staleness` runs hourly and marks active listings stale when their last successful exact-asset check is older than 24 hours. Deal creation and UPI reveal also perform a live Steam inventory check and require a successful result from the last 30 minutes.
- `/api/cron/shortlist-alerts` runs ten minutes after each hourly staleness sweep. It creates buyer-scoped alerts when a shortlisted listing moves by at least 5% and Rs 500, becomes stale, frozen, sold, or cancelled, or returns to active verified state. Snapshot baselines and fingerprints keep unchanged runs idempotent.
- `/api/cron/offer-expiry` runs twenty minutes after each hour. It expires open and countered negotiations after their selected 24-hour to 7-day window, appends a system event and audit record, and creates idempotent buyer/seller alerts. Production requests require the cron bearer token.
- `/api/cron/deal-execution-reconciliation` runs forty minutes after each hour. It expires only pre-payment reservations, releases fresh listings or marks stale ones for recheck, repairs orphaned terminal reservations, and creates admin risk alerts for live deal/listing mismatches. It never auto-cancels after payment proof exists.
- Every pricing run is stored in `PriceSyncRun` with provider outcomes, counts, warnings, and errors. The admin console shows the latest health metrics and recent run history; apply Prisma migrations before enabling the hosted cron.

## Listing Ownership Verification

- Every attempt records its trigger, provider source, expected/observed asset ID, result, failure reason, actor SteamID64, and check time.
- Successful seller or admin refreshes reactivate stale listings; frozen, cancelled, and sold listings keep their business status.
- Missing, mismatched, private, provider-error, and explicitly non-tradable assets make an active listing stale.
- Seller setup shows listing verification health and an exact-asset refresh action. Admin shows stale counts, recent failures, and a manual recheck action.
- The full seller UPI value is omitted from the deal-room server payload until risk acceptance succeeds.

## Skin Check 2.0

- Inputs cover exact skin and wear, float, pattern, stickers, seller ask, deal source, seller Steam profile, trade/inspect link, and play/collect/resell goal.
- Fair range, negotiation target, confidence, freshness, and source counts come from fresh independent `PriceObservation` rows. The seller's ask is never used as the fair-value anchor.
- Unknown items return `INSUFFICIENT_DATA`; SkinSherpa does not borrow a seeded or partially matched listing.
- A safer deal-room CTA appears only when an active ownership-verified listing matches the exact market hash name and every supplied float, pattern, sticker, seller, and inspect-link signal.
- Invalid seller profiles and non-Steam links produce explicit avoid warnings. Price-only checks remain available but cannot claim a verified seller, safety score, or exact asset.
- Results include scam warnings, a pre-payment checklist, buyer-goal liquidity cautions, and an asset-verification next step.
- No-data results can request price coverage for an exact market hash name. Requests are deduplicated for six hours, stay tracked for 90 days, and move through `PENDING`, `COVERED`, `FAILED`, or `EXPIRED` without inventing a quote.
- `/admin` shows pending, covered, and failed coverage health plus recent targets. Authenticated admins can trigger the provider sync manually when the Prisma repository is enabled.

## Transaction Limits

SkinSherpa applies internal trust-based caps before a listing or deal room can proceed. These are product risk limits, not bank guarantees.

- New and unverified sellers start at low single-deal and active-exposure caps.
- Sellers earn higher limits through finalized clean deals, phone verification, UPI declaration, admin review, and no disputes or rollback reports.
- The policy tracks both single-deal size and active exposure across live listings/deal rooms.
- High-value tiers require stronger payment identity signals and manual review.
- [NPCI's public UPI FAQ](https://www.npci.org.in/what-we-do/upi/faqs/) says normal UPI is up to Rs 1 lakh per transaction, while banks/apps may impose their own lower limits. SkinSherpa therefore keeps ordinary direct-P2P caps at or below that threshold unless a manual high-value review tier is granted.
- Admins can manually override a seller's transaction tier, single-deal cap, active-exposure cap, and review note from `/admin`.
- Every manual limit review writes a `SELLER_LIMIT_REVIEW` audit log.

Policy implementation: `src/lib/trust/transaction-limits.ts`.

## Explainable Seller Trust

- `seller-trust-v1` deterministically scores Steam connection, exact-item ownership evidence, phone verification, payment identity status, finalized deals, seller-fault disputes, admin review, rollback reports, and suspension state.
- Public seller profiles show every positive, caution, and risk reason with its score contribution. UPI declaration is explicitly distinguished from buyer-confirmed or partner-verified payment identity.
- `TrustScoreSnapshot` stores the score, model version, trigger, reason list, policy inputs, and an input fingerprint. The seller/input fingerprint pair is unique, so repeated no-op events do not create misleading history.
- Snapshots are recalculated after seller connection, ownership changes and stale sweeps, deal finalization, seller-fault dispute resolution, suspension, and admin limit review. Direct fixed-point mutations are not used.
- The admin seller queue shows the latest trust model and trigger; the public seller page shows recent score history.

## Verified Buyer Marketplace

- `/listings` searches exact listings across skin name, sticker, seller, category, and wear, then filters by liquidity, pricing confidence, price position, and maximum INR ask.
- Recommended order combines observation-backed fair-range position, liquidity, confidence, exact-asset verification freshness, seller trust, and whether the ask exceeds the seller's direct-P2P policy limit.
- Marketplace seller summaries deliberately omit full and masked UPI values, internal user IDs, phone state, and other payment details.
- Steam-authenticated buyers can save listings to a persistent shortlist. Sellers cannot shortlist their own listings.
- Up to three exact listing IDs can be compared through a URL-addressable view covering ask, fair range, premium/discount, liquidity, seller trust, verification age, and direct versus manual-review route.
- The buyer dashboard shows current shortlisted state even when a saved listing becomes stale, frozen, sold, or cancelled. Operational alerts link back to the exact listing.
- `ListingShortlist` stores the buyer/listing pair plus the last processed price, status, and ownership state. The pair is unique, so repeated saves are idempotent.

## Guarded Offer Negotiation

- A Steam-authenticated buyer can offer a whole-INR amount on an active exact-asset listing, add a 280-character note, and choose a 24-hour to 7-day expiry.
- Offer validation rejects self-offers, duplicate active buyer/listing threads, stale ownership, inactive listings, unsupported market-relative prices, and malformed expiry windows.
- Sellers can accept, counter, or decline an open offer. Buyers can accept or decline a seller counter, or withdraw an active thread. Every transition appends an immutable `ListingOfferEvent` with the actor role and current terms.
- Offer contexts use the public marketplace seller summary and never expose full or masked UPI details.
- Acceptance performs a live exact-asset Steam check, then rechecks 30-minute ownership freshness, listing status, seller suspension, single-deal limit, active exposure, open-room count, and existing live deals.
- Directly eligible offers atomically create one deal room at the negotiated amount, recompute the safety score and verdict, link the deal back to the offer, write an audit record, and alert both parties.
- Offers blocked by seller policy move to `MANUAL_REVIEW` without creating a deal or revealing payment details. Admin approval requires an explicit reviewed seller limit that makes the amount and exposure eligible; it never silently bypasses policy. Admin rejection requires a reason and alerts both parties.
- The PostgreSQL path uses a partial unique active-thread index plus a per-listing transaction lock during conversion. Demo and Prisma repositories implement the same state and authorization contracts.

## Guarded Deal Execution

- Direct checkout, accepted offers, and admin-approved offers atomically move one listing from `ACTIVE` to `RESERVED`, copy its seller-side `expectedAssetId` into the deal, and close competing active offers with system events and buyer alerts.
- Created and terms-confirmed rooms reserve for 24 hours. Risk-accepted rooms reserve for 4 hours. Buyer/seller cancellation requires a reason and is available only before payment proof; admin override remains audited.
- Payment proof removes the automatic expiry deadline but keeps the exact asset reserved. Rejected proof does not rewind the room to a no-payment state.
- Before seller handoff, ownership is refreshed again. The seller must record the exact `steamcommunity.com/tradeoffer/{id}` URL, matching numeric offer ID, and reserved seller asset ID.
- Buyer receipt refreshes the connected buyer inventory, matches item/class/instance identity, records the buyer-side inventory asset ID, and only then starts the 8-day Trade Protection timer.
- A buyer or seller can report a Steam rollback only during Trade Protection monitoring. The report stores actor, reason, evidence, event, audit record, and scoped alerts; it blocks finalization without assigning fault or claiming recovery.
- `/admin?queue=execution` separates expired holds, reservation mismatches, rejected/stalled payment proof, delayed handoff/receipt, and rollback reports. Controlled cancellation/release actions require reasons and preserve history.
- The forward migration backfills expected assets, cancels duplicate legacy live rooms deterministically, records repair events, and reserves one winning room per listing before adding indexes.

## Verification

```bash
npm run lint
npm run test
npm run build
```

GitHub Actions runs Prisma generation, TypeScript, lint, tests, and production build on pushes to `main` and on pull requests.

Deploy committed database migrations before starting a production release:

```bash
npm run db:migrate:deploy
```

## Production Preflight

Before deploying a real-money environment, run:

```bash
npm run preflight:prod
```

The script reads `.env` by default and fails on blocking production hazards: the explicit production runtime mode is missing, demo store or demo logins are enabled, database/app URL/admin IDs are absent, session/cron/encryption secrets are weak, `APP_URL` is local, or Vercel Blob lacks storage credentials. Vercel production builds run this gate automatically. It warns when evidence storage is still local/mock because production needs managed private storage for payment proof files.

## Ops Runbooks

Operational response procedures live in [`docs/ops-runbooks.md`](docs/ops-runbooks.md). They cover fake payment proof, Steam rollback/trade reversal, UPI identity mismatch, high-value representative consultation, alerts, transaction limit review, evidence handling, and incident closure.

Current test coverage focuses on:

- Seller trust scoring
- Deal risk scoring
- Deal/listing state transitions
- Trade Protection finalization lock
- Steam OpenID validation
- Steam inventory parsing
- Demo-vs-real Steam session labeling
- Signed-in dashboard scoping for buyer and seller accounts
- Offer validation, state transitions, participant/admin authorization, repository parity, expiry cron authorization, manual review, and role-specific UI states

## Important Product Guardrails

- Direct UPI details are masked until the buyer accepts the non-custodial risk checklist.
- Opening a deal and revealing UPI both require a current exact-asset Steam verification.
- Payment, Steam handoff, and buyer receipt cannot use generic state transitions; each boundary requires validated evidence.
- Seller reputation is not incremented until deal finalization.
- Disputes block finalization.
- Every deal transition should create a `DealEvent`.
- Every admin moderation action should create an `AuditLog`.
- Escrow UI must remain hidden while `ENABLE_PARTNER_ESCROW=false`.
- Sensitive route handlers use lightweight per-IP/session rate limits. Production should still add platform/WAF rate limiting.
