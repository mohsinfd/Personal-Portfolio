# Station support — bounded local demonstration

Owner direction, 2026-11-08: “go” following the three-slice station visit,
supporter acknowledgement and recoverable encrypted preservation proposal.
This record fixes the implementation scope before coding. It authorizes the
synthetic local demonstration below, not public deployment or professional review.

## Runtime and boundaries

Add an isolated `sandbox/station-support` service and browser client, using the
existing Node runtime and platform APIs with no downloaded application libraries.
The production Fastify/PostgreSQL/Next.js/AWS stack remains the target; this
loopback-only executable spike is not a replacement for it. Service binds only
127.0.0.1, rejects other Host/Origin values, never opens a public listener, and
requires explicit synthetic-demo acknowledgement before creating sessions.
No cloud account, deployment, paid service, SMS, email or real recipient outreach.

Android gets one explicitly labelled local-demo entry in About/demo tools. It
opens only http://localhost:8787 in an isolated WebView. INTERNET permission and
an exact localhost cleartext exception are authorized solely for this loopback
demo through adb reverse; other cleartext destinations stay denied. The only
JS/native bridge accepts a bounded recovery-card string and opens an explicit
system document destination; it cannot read files/vaults, invoke calls or choose
a destination. No vault access, WebView file/content access, external navigation,
background capture or automatic sensor permission. Original five stores and
existing capture behavior stay unchanged. Desktop users can run the same client.

## One session, two roles

Owner chooses station text (120 characters), an optional note (600 characters),
whether each is disclosed, and a 15/30/60 minute check-in interval. These are
synthetic user assertions, not legal conclusions. Both fields start unselected
for sharing. Unknown station is allowed. All text is encrypted client-side before
upload. The server sees session IDs, timestamps, role capabilities, ciphertext
length/digest and session status, never plaintext fields or encryption secrets.

Owner explicitly reveals a short-lived supporter link after checking its selected
scope. Tokens/secret material travel only in URL fragments and Authorization
headers; the client removes the fragment immediately and keeps secrets in RAM.
No localStorage, telemetry, request-content logs, third-party resources or search
indexing. The link holder can view only the separately encrypted selected fields,
acknowledge availability, decline, or request contact. Possession is not verified
identity. Opening the page is not acknowledgement. No automatic communications
are sent. A contact request is visible on refresh; no delivery notification claim.

State separates owner open/safe/closed, supporter pending/acknowledged/declined,
last owner update and check-in overdue. “Overdue” never means detained, harmed or
unreachable. Client shows disconnected/stale status after failed refresh and never
retains a success indicator for a failed mutation. Read-only recovery capability
cannot acknowledge, edit or upload. Owner can revoke supporter access without
deleting records; previously viewed plaintext cannot be recalled.

## Preservation and recovery spike

Use the existing private-demo NSAE0001 transport composition byte-for-byte:
PBKDF2-HMAC-SHA256, 600000 iterations, AES-256-GCM, 36-byte header, independent
64KiB records, authenticated final marker. Browser implementation uses platform
WebCrypto; no custom primitive. This transports a new explicitly versioned
synthetic JSON payload, not an importable incident ZIP or a production evidence
envelope. Owner and supporter use independent random ASCII secrets. The server
cannot decrypt private material with a supporter capability or selected-view key.

This does not implement or change production BIP39/Argon2/HPKE, evidence sealing,
hash-chain, KMS receipts or object_primary_sealed. Those baseline gates remain.
Local-demo receipt means only the ciphertext digest/length was checked and written
to this computer; show “saved to demo computer”, never “cloud protected”.
Every receipt is checked against the exact uploaded bytes, and recovery checks
digest, authentication, expected session/object/kind before displaying content.

Explicit foreground voice capture produces independently playable short clips
with honest inter-clip gaps and a 60-second demonstration cap. Each completed clip
is encrypted and put into an IndexedDB outbox before upload; interrupted uploads
retry the same object ID and identical bytes. IndexedDB contains ciphertext and
opaque metadata, not keys/text. Backgrounding stops the recorder; existing native
foreground audio is not reused or changed. A file picker can also add a selected
recording, at most 8MiB per object and 24MiB per session. Nothing reads private
incidents. Storage/write failure never claims successful preservation.

Owner must download a recovery card before recording. It holds a read-only
capability and encryption secret; losing both card and original RAM secrets is
unrecoverable. Card is deliberately user-saved outside the app; never clipboard-
copied automatically. Another browser can use it to decrypt confirmed uploads
with the original page closed. Recovery does not require its cookies/storage.
Unuploaded material has not reached the computer and cannot be recovered there.

## Persistence, limits, tests and rollback

Service persists ciphertext and bounded session state atomically under an ignored
`.local` directory, with restrictive file modes where supported. Single serialized
writer, fixed schemas, idempotent object IDs/commands, expiry and capability checks.
Sessions expire after 24 hours for this synthetic-only spike; expired material is
inaccessible and purged by the demo service. This is not a change to the production
30-day policy. Limits: 20 sessions, 128 objects/session, bounded requests/rate.
No silent plaintext caching. No original media mutation or public evidence feed.

Verify actual browser owner -> API -> disk -> supporter, acknowledgement vs opening,
scope restrictions, revoke, check-in time/staleness, wrong tokens, wrong role,
tampering, duplicate/conflicting retry, restart and independent-browser recovery.
Compile the actual Android demo, inspect EN/HI and microphone cancellation where
available; install only if exactly one authorized physical phone is present.
Record unavailable checks honestly. Keep the inherited dirty whole-APK runner.

Rollback is a forward-version app without this entry, preserving existing vaults.
Stop the isolated service and remove adb reverse when no longer demonstrating.
No production gate is marked passed. Public hosting, real-data trial, independent
crypto/privacy approval and actual cloud integration are separate release work.

## Scoped inventory, threats and compliance register

This appendix records the isolated demo delta. Existing production inventories,
the production permission register and blocked release gates are not promoted.

| Data / capability | Location and lifetime | Boundary |
| --- | --- | --- |
| Fictional station, note and selected audio | Plaintext only in active client RAM; encrypted objects on demo computer for 24h | Private and shared objects have independent random secrets |
| Session/status/timestamps/object sizes and hashes | Computer JSON state, 24h | Opaque metadata remains visible to the service; no verified event claim |
| Owner/supporter/recovery access | Raw bearer tokens in client RAM; SHA-256 hashes in service state | Role and scope checked on every API request |
| Pending upload | Ciphertext-only IndexedDB until acknowledged/deleted by retry | No plaintext keys or narrative persisted; original RAM owner credentials needed to retry |
| Supporter invitation | Explicitly revealed fragment, removed from current URL after opening | Anyone retaining link has its selected access; identity not established |
| Recovery card | Explicit user-chosen file, outside managed retention | Read capability plus private secret; user must safeguard/remove exported copies |
| Recovered audio export | Explicit desktop download destination | Plaintext export outside app retention; no automatic deletion |

Threats addressed: cross-role/cross-session access (deny-by-default and negative
tests); altered/truncated/substituted objects (digest, NSAE authentication and
payload binding); duplicate retry (same object ID, identical bytes); web-origin
abuse (loopback bind, Host/Origin checks, CSP/no CORS); leaked URL fragments
(immediate removal, no referrer, no third-party resources); false acknowledgement
or safety state (explicit distinct transitions); stale connection (last-confirmed
labels); capture interruption (completed clips only, honest gaps); vault exposure
(no vault bridge, isolated WebView, FLAG_SECURE, clear on leave).

Residual risks: bearer-link theft, malicious local software, saved recovery-card
exposure, browser/runtime compromise, computer failure and screenshots/copied
plaintext on a supporter device. Revocation cannot recall prior disclosure.
Service file modes are best effort on Windows and do not replace OS account
controls. No remote encrypted-kit recovery or production evidence receipt exists.

Permission delta: INTERNET only, with localhost HTTP allowed for adb reverse.
No contact/SMS/location/storage permission or analytics is added. Existing
microphone permission is requested only at the record action. No new SDK/npm
dependency or processor is introduced; Node 22 built-ins and platform WebCrypto,
MediaRecorder, Android WebView and SAF form the demo runtime inventory. Tested
host Node 22.14.0, Chrome 156.0.8078.80, Android API 36; no new production SBOM
dependency entry is generated. No production crypto/retention contract changes.

Independent recording/legal/privacy/security/accessibility acceptance, provider
activation, production signing, real-data retention and public-hosting compliance
remain NOT OBTAINED / NOT ACTIVATED. A local functional test closes none of these
human gates. No substantive legal guidance was authored in this slice.
