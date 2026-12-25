# Next visit — private follow-through slice

Human direction: the owner's “go” following the proposed next-visit feature and
polish of the screens it uses. This is bounded private collaborator evaluation,
not public production authorization or professional approval.

## Contract

For an ended incident, after device-credential authorization, show the latest
saved follow-up and earlier snapshots. Explicitly save a next step, preparation,
questions, optional user-entered timing/source note, and a reported outcome
(planned, completed, return, redirected, no response, unsure) with optional detail.
No inferred deadlines, legal advice, reminders, verification, delivery, recipients,
contacts, calendar integration, new permission, dependency or network behavior.

These are a guided composition of existing user-authored timeline text, not new
vault columns or a separate data store. Each explicit changed save appends one
bounded, readable bilingual v1 note to the existing 50-entry timeline. Earlier
snapshots are retained; the UI uses append order, not the device clock, to identify
the latest. The timeline timestamp means “recorded now”, never a future visit or
an independently verified occurrence. Arbitrary/unrecognized timeline text is
left intact and is never treated as a follow-up. Generic timeline edits can make
a snapshot unrecognizable; it remains readable there. These notes are user
statements, not tamper-evident audit records.

All free text is optional except the next step, bounded per field, and saved only
by explicit action. Existing encrypted notebook retention/deletion and encrypted
incident/whole-vault backup apply unchanged. Timeline-inclusive summary/share/
dossier exports can include these notes under their existing authorization and
selection controls; the UI explains this. Helper PDF selection remains unchanged
and does not automatically add follow-up notes. No plaintext draft persistence,
saved-instance text, autofill, logs, analytics, clipboard action or automatic share.

Opening requires a fresh credential. Leaving/backgrounding/recreation clears
unsaved private state and requires reopening; Back asks before discarding an
edited draft. Missing/active incidents, active capture, stale updates, full
timeline and write failures fail safely. Atomic replace-if-current preserves
concurrent changes. No save on cancel or opening; no-op save consumes no entry.
Saving already explicitly requested may complete while backgrounded; reopen
reads durable truth rather than claiming failure. A failed write can be retried
with the same snapshot ID, detecting an already-written identical snapshot.

## Scope, verification and rollback

Implement a small pure follow-up codec/reducer, native EN/HI activity, links from
summary/dossier/helper preview, and an isolated fixed fictional example. Reuse
the current shared accessible scrolling styles. Verify codec boundaries,
history/order, duplicate/no-op/stale writes, schema-4 serialization, encrypted
store/restore compatibility, actual APK build and available runtime interactions.
Record unavailable physical/OEM, independent security/accessibility and signing
acceptance honestly. Do not run the unrelated dirty whole-APK runner.

No original media, cryptography, schema, storage capacity or retention changes.
Rollback is a forward-version build of earlier source: saved follow-up entries
remain ordinary readable timeline notes. Never uninstall, clear data or downgrade
to implement rollback. Formal Phase 1 gates remain unchanged.

Trace: FR-AFTER-001/002/008, PR-002/004/005; existing timeline user-note contract.
