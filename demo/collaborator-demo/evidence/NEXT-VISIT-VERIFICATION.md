# Next visit v0.78 — bounded verification

Date: 2026-09-05. Private collaborator evaluation, not public-production approval.

## Artifact

- Version 0.78.0-next-visit-demo, code 80; package org.nyayasaathi.prototype.solod0.
- Actual Java/resources compiled: 339 classes; min API 26, target API 36.
- Release DEX, non-debuggable; Android run-as explicitly denied access as non-debuggable.
- Existing demonstration certificate retained for in-place updates. No production
  signing ceremony, independently supplied key or certificate rotation.
- APK: 1,274,841 bytes.
- SHA-256: f26021124650bf18cf0d1173b373d56a8a81116785bb40c36dc008629a6df00c.
- Five permissions unchanged: camera, microphone, notifications, foreground service
  and foreground microphone service. No INTERNET or new dependency/schema.

## Commands and focused evidence

1. `./tools/sandbox/verify-next-visit-v1.ps1` — PASS, 336 actual-Android
   assertions, 51 EN/HI resource keys, privacy wiring checks. Final production
   sources compiled in a separate synthetic test APK/UID; no Nyaya Saathi vault
   accessed by the harness. Assertion count includes every truncated prefix of
   one fixed sample, not 336 separate user journeys.
   - All six reported outcomes, Hindi, multiline normalization, per-field maxima,
     blank/invalid/control-character rejection, malformed/unknown/truncated notes.
   - Preserve ordinary timeline notes and earlier snapshots; active incident denied;
     same-ID retry and unchanged save do not append; conflict IDs fail; backwards
     device clock does not change append-order latest; full timeline leaves data intact.
   - Actual schema-4 JSON round trip and readable schema-3 projection.
   - Actual Android encrypted-store save/reload, stale compare-and-swap denial,
     unchanged durable contents after denial, absent plaintext marker on disk,
     deleted-note non-resurrection.
   - Actual summary, incident ZIP payload and whole-vault inner archive round trip
     preserve the new notes. This does not claim a new passphrase/transport UI test.
2. `node tools/sandbox/verify-practical-live-use-v1.mjs` — PASS, 52 JVM behavioral
   assertions and production wiring. Not an OEM camera/audio acceptance run.
3. `node tools/sandbox/verify-restorable-incident-schema4-v1.mjs` — PASS, 40
   compatibility/model/source assertions, 10 negative cases, 10 rejected source
   mutations. Distinct from the actual Android archive tests above.
4. Direct collaborator builder with `-Collaborator -AllowPreviewSigning` — PASS;
   signature, identity, version, exact permission inventory, release flag checked.
   A second build to `.local/next-visit-repro` was byte-identical by SHA-256.
5. `git diff --check` — PASS. No applicable root fast wrapper exists in this
   foundation package; the documented sandbox builder and focused scripts used.

## Actual installed app

API 36 x86_64 emulator, headless/read-only, no snapshot saved. No physical phone
was detected at either device check. Existing emulator installation was updated
without uninstalling or clearing its data. A fresh ephemeral user 10, named
NyayaNextVisitSynthetic, isolated the manually entered fictional incident and PIN.

- Final APK cold MainActivity launch observed at 630 ms after an in-place update;
  this is one emulator observation, not a p95 or reference-phone measurement.
- Normal English fictional next-visit screen inspected visually; 1.5x Hindi
  inspected visually. Text wraps and the page scrolls. Screenshots contain only
  the fixed fictional example; private FLAG_SECURE was not bypassed.
- Created a notes-only incident without activating a sensor; closed it, opened
  summary and the credential-gated next-visit screen.
- Cancelled opening credentials: stayed locked and showed explicit denial.
- Correct test credentials: empty state, explicit plan + preparation save,
  returned overview with one timeline entry and nothing sent.
- Updated result and selected Return needed: two snapshots. Expanded history
  showed the earlier Planned entry and its earlier saved time, unchanged.
- In-place APK update retained both saved snapshots. The final direct shortcut
  from Saved incidents opened the appropriate plan, avoiding a long summary.
- Entered an UNSAVED marker, opened Android Settings to actually leave the app,
  then Back: screen was locked and said unsaved fields were cleared. Fresh
  credentials reopened Return needed with two entries and no UNSAVED marker.
- Returned to original emulator user 0; Android automatically discarded the
  ephemeral test profile and its fictional records. Original user data was not
  cleared. The temporary emulator session is closed without saving a snapshot.

## Test correction / defensive hardening

The newly created emulator profile initially had user_setup_complete=0. Home
presses did not background the app, so an early apparent draft-clear failure was
not valid lifecycle evidence. Enabled setup completion only on this synthetic
profile and verified a real activity switch to Settings. The implementation now
clears onPause rather than waiting for onStop, defensively covering fast switches.
The real background/reopen assertion above passed with the final APK. No claim
is made that the initial Home sequence proved a production defect.

## Limits and rollback

No physical/OEM, full historical regression, screen-reader/Switch Access audit,
200% screen matrix, full disk-failure/process-kill race matrix, independent legal,
privacy/security review, production signing or store publication passed here.
Core capture and legal guidance were not changed. The inherited whole-APK runner
modification was preserved and neither executed nor staged.

The follow-up is a readable composition of the existing bounded timeline text:
50 total timeline entries per incident, no separate checklist/reminder database,
no simultaneous task scheduler. Generic editing/deleting a timeline note can
change/remove its structured recognition; these are not immutable audit records.
An older compatible app still sees the text. Rollback is a forward-version build
of the previous source, never uninstall/clear storage or delete evidence.
