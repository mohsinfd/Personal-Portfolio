# SkinSherpa Ops Runbooks

These runbooks are for the current non-custodial MVP. SkinSherpa records evidence, risk state, and moderation decisions; it does not hold skins, hold buyer money, or route seller payouts.

## Launch Preflight

Run before every production deploy:

```bash
npm run preflight:prod
npm run lint
npm run test
npm run build
```

Blocking production issues:

- `USE_DEMO_STORE=true`
- demo Steam/admin login enabled
- `APP_RUNTIME_MODE` is not `production`
- missing `DATABASE_URL`, `APP_URL`, `APP_SESSION_SECRET`, `SELLER_DATA_ENCRYPTION_KEY`, `ADMIN_STEAM_IDS`, or `CRON_SECRET`
- weak placeholder secrets
- localhost/non-HTTPS `APP_URL`

Warnings that should be resolved before real-money traffic:

- `PRIVATE_EVIDENCE_STORAGE=local`
- `PRIVATE_EVIDENCE_STORAGE=mock`
- `ENABLE_PARTNER_ESCROW=true` without legal and provider approval

## Suspected Fake Payment Proof

1. Open `/admin?queue=proofs` and search the deal code, UTR/RRN, buyer, seller, or item.
2. Open the deal room and inspect payment proof metadata: UTR, amount, payer name, payer UPI, file hash, and upload time.
3. Reject immediately if the amount does not match the deal, the UTR is reused, the file hash is reused, or the buyer uploaded a mismatched file type.
4. Ask buyer for corrected proof only inside the deal room context.
5. Escalate to dispute when seller reports no settlement after a plausible proof upload.
6. Record a clear rejection reason. Avoid free-form accusations; write observable facts.

Current system controls:

- UTR/RRN normalization and duplicate checks
- exact INR amount match
- MIME allowlist plus magic-byte signature check
- SHA-256 proof fingerprinting
- seller review queue and admin visibility
- private evidence access restricted to admins

Remaining external control needed:

- bank/payment-provider reconciliation or verified collect/escrow callback

## Steam Rollback Or Trade Reversal

1. Open `/admin?queue=execution` and search the deal code or item.
2. Confirm the report identifies the recorded Steam offer, seller-side reserved asset, buyer-side received asset, reporter, reason, and report time.
3. Open the linked dispute and mark it under review with the Steam history/evidence being checked.
4. Keep the exact listing reservation and finalization blocked while review is open.
5. Resolve as seller fault only when rollback evidence points to seller-side failure or misrepresentation.
6. Resolve as buyer fault only when buyer evidence is absent or materially contradicted.
7. Confirm cancellation resolution released or froze the listing reservation and retained every event/evidence row.

Current system controls:

- 8-day Trade Protection finalization guard
- party-submitted rollback report with immutable evidence and audit history
- exact Steam offer ID plus seller/buyer inventory asset identities
- daily reminder cron for expiring/finalizable protected deals
- disputes block finalization
- seller-fault outcome reduces seller trust and freezes active listing

Remaining external control needed:

- Steam trade-history and rollback monitoring integration

## Deal Execution Reconciliation

1. Open `/admin?queue=execution` and triage rollback or reservation mismatches before timeout/stall warnings.
2. For `EXPIRED_RESERVATION`, confirm no payment proof exists; the hourly job may cancel and release only `CREATED`, `TERMS_CONFIRMED`, or `RISK_ACCEPTED` rooms.
3. For `RESERVATION_MISMATCH`, stop payment/trade progress and compare `expectedAssetId`, listing `reservedByDealId`, listing status, and current Steam ownership.
4. For `PAYMENT_STALLED`, do not cancel automatically. Review proof/rejection and obtain seller or payment-provider evidence.
5. For `TRADE_STALLED`, compare the recorded Steam offer URL/ID, seller submitted asset, and buyer inventory receipt before resolving.
6. Admin cancellation/release requires a specific reason. After any override, verify the `DealEvent`, `AuditLog`, party alerts, and final listing state.

Deploy the execution migration before enabling the hourly cron:

```bash
npm run db:migrate:deploy
```

## UPI Name Or Identity Mismatch

1. Open `/admin?queue=disputes` and search buyer, seller, or UPI-related summary.
2. Compare declared seller UPI mask, buyer-entered payer name, and payment proof metadata.
3. Do not tell a buyer to pay a different identity outside the deal room.
4. If mismatch appears before payment, keep the deal paused.
5. If mismatch appears after payment, require seller confirmation or provider/bank reconciliation before allowing progress.
6. Resolve with a concise note that names the verified evidence source.

Current system controls:

- seller UPI masking until buyer risk acknowledgement
- payment proof stores payer name/UPI when provided
- payment confirmation remains seller-confirmed, not assumed by screenshot

Remaining external control needed:

- bank-confirmed account holder verification or payment provider identity callback

## High-Value Representative Consultation

1. Open `/admin?queue=concierge`.
2. Search requester, item, seller, or estimated value.
3. Do not accept until the checklist is complete:
   - identity verified
   - asset verified
   - limits reviewed
   - payment route approved
   - release plan agreed
   - custody scope signed off
4. Open the representative session only after acceptance.
5. In the session, record payment route, release plan, completed steps, and representative notes.
6. Mark `READY_TO_EXECUTE` only when all execution steps are complete.
7. Mark `COMPLETED` only after evidence and release sequence are both recorded.

Important:

- The MVP room records readiness and coordination.
- Actual custody or escrow handling requires explicit legal and operational approval.

## Operational Alerts

Use `/notifications` for account-scoped alerts and `/admin?queue=alerts` for ops-wide alerts.

Alert handling rules:

- Acknowledge only after the linked queue item has been reviewed.
- Leave risk alerts open until the underlying dispute/proof/session is resolved.
- External delivery rows are intentionally skipped until verified email/WhatsApp/Telegram providers are configured.

## Transaction Limit Review

1. Open `/admin?queue=sellers`.
2. Search seller name, tier, UPI state, or review note.
3. Check finalized deals, trust score, disputes, rollback reports, phone verification, UPI state, and admin review state.
4. Prefer automatic tiering unless there is a documented reason.
5. When overriding, set a review note with duration or condition for re-review.
6. Keep ordinary direct-P2P limits at or below the UPI reference ceiling unless high-value manual review is approved.

## Offer Manual Review

1. Open **Offer safety reviews** in `/admin` and confirm the exact item, buyer, seller, negotiated amount, current seller cap, and the policy reason that paused conversion.
2. Do not approve while the seller is banned, the listing is inactive, the exact asset cannot be reverified, or another live deal already uses the listing.
3. Review seller trust, finalized history, disputes, rollback reports, open rooms, active exposure, payment identity status, and the negotiated amount against fair value.
4. When approval is supportable, save a documented seller single-deal and exposure limit first. The offer approval action must still pass normal transaction-limit evaluation.
5. Enter a specific operations reason, then approve. Approval rechecks the Steam asset and atomically creates the linked deal at the negotiated amount.
6. If the risk is not supportable, enter the reason and reject. Rejection closes the thread and alerts both buyer and seller; it does not create a deal or reveal payment details.
7. Confirm the `ListingOfferEvent`, `AuditLog`, and buyer/seller operational alerts were written. For an approved offer, also confirm the deal event says it came from a reviewed offer.

## Evidence Handling

- Treat uploaded proof as sensitive private evidence.
- Do not expose private evidence URLs to non-admin users.
- Prefer short-lived signed reads in production private storage.
- Do not use local/mock evidence storage for real-money production traffic.

## Incident Closure

Every closure note should answer:

- What happened?
- What evidence was reviewed?
- Which party can proceed, if any?
- What system state changed?
- Whether seller trust, listing status, or transaction limits changed.
