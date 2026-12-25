# Free remote station demo v0.80 — verification

Date: 2026-11-08, Asia/Calcutta. Fictional technical demonstration only.

## Artifact and runtime

- APK `0.80.0-free-remote-demo`, code 82, package unchanged.
- 344 actual Java/resource classes; release DEX, non-debuggable; min API 26,
  target API 36. Existing demonstration certificate and v2 signature verified.
- Six permissions unchanged from v0.79. No new Android SDK, vault schema or
  production crypto source. APK 1,283,111 bytes; SHA-256:
  `7474e102e168a43f1206147bcdb5fd73f07ca5cc4e89c94b5fc5da5ea7cc0cdd`.
- Free tunnel CLI 2026.10.7, official GitHub asset size/SHA-256 verified before
  execution. Auto-update disabled; inherited tunnel settings removed; explicit
  empty configuration avoids using a pre-existing account configuration.
- Laptop service still binds 127.0.0.1. Cloudflare provides a temporary trusted
  HTTPS address. Separate demo directory, no Windows service or firewall changes.

## Executed checks

1. `node tools/sandbox/verify-station-free-remote.mjs PLAYWRIGHT_PATH` — PASS,
   23 assertions over the actual public HTTPS tunnel, using separate Chrome
   owner/supporter/recovery contexts. No ignored HTTPS/certificate errors.
   Missing/wrong demo-start capability denied; foreign Origin denied; missing
   write Origin denied; unapproved Host denied via an actual raw HTTP request;
   invalid public-origin configuration denied; status/health exclude creation
   secret; fragment removal; selected disclosure excludes private station;
   opening invitation is not acknowledgement; explicit acknowledgement reflected
   to owner; offline last-confirmed status and reconnect; encrypted audio upload;
   original owner context closed; independent read-only recovery and exact
   844-byte synthetic WAV download; no unhandled page errors or request-URL
   creation-secret leakage. Final evidence:
   `.local/station-free-check-fbce050a-6d92-463a-9f50-21103bdacf87`.
2. `node tools/sandbox/verify-station-support-v1.mjs` — PASS, 85 assertions.
   Retained default local profile, roles, scopes, retry/idempotency, persisted
   restart, expiry, receipts and transport tamper/truncation checks.
3. `node tools/sandbox/verify-station-support-browser.mjs PLAYWRIGHT_PATH` — PASS,
   25 local browser assertions, including interrupted transfer, fake-device audio,
   denied microphone, independent recovery and exact bytes. Evidence:
   `.local/station-support-browser-4c2e4bba-bf7d-4034-b491-7b0aa3d937c0`.
4. `node tools/sandbox/verify-station-demo-endpoint.mjs` — PASS, 34 assertions
   against the actual Java endpoint policy compiled/run on the JVM. Rejects HTTP,
   userinfo, deceptive hosts, encoded host, bad ports/paths, query strings and
   arbitrary/oversized fragments; valid HTTPS/443 start links normalize correctly.
5. Existing direct collaborator builder — PASS, actual APK and metadata above.
6. Controlled launcher Ctrl+C — PASS: server listener closed, tunnel child ended,
   status changed to offline, creation capability removed from generated owner
   HTML. New hardened launcher started successfully afterward. Automatic two-hour
   timer is wired but was not wall-clock tested for two hours. Hard process-kill,
   laptop power failure and independent provider uptime are not acceptance claims.
7. PowerShell launcher/installer syntax and `git diff --check` checked. Installer
   verified existing pinned CLI as well as its initial download. Bundle generator
   checks required entries, APK metadata hash and exclusion of keys/test stores.

## Actual Android app

API 36 x86_64 headless/read-only emulator. Existing installation updated in place,
without clearing its data or reading a private incident. No physical phone was
connected. Initial connection failed because this test emulator had airplane
mode enabled and Wi-Fi disabled. After enabling emulator Wi-Fi, DNS and the real
public HTTPS endpoint worked. No network workaround or TLS bypass was added to
the app, and no adb reverse was used for the remote check.

- Native temporary-link entry, explicit fictional confirmation and exact-origin
  WebView opened the trusted public page. Secure-window behavior preserved.
- Actual session creation and client-side encryption produced laptop receipts
  and an empty outbox. A first UI observation caught pending async work; a later
  observation confirmed the final receipt rather than assuming success.
- Native recovery-card bridge worked on the HTTPS origin; chosen Android SAF
  destination confirmed saved. After leaving the Android page, that native-saved
  card retrieved and decrypted the actual private synthetic note object through
  public HTTPS, including digest and expected payload binding checks.
- English remote supporter screenshot visually inspected: layout, scope/status,
  explicit availability action and laptop/temporary limitations legible.
- Native microphone/OEM behavior, physical phone, TalkBack and independent legal,
  privacy/security/accessibility review remain unverified. Existing v0.79 actual
  Android/WebCrypto container interoperability is retained; transport unchanged.

## Boundaries

No account, paid resource, purchased domain, advocate, alert, external recipient
message or production deployment was created. The tunnel exposes the synthetic
service temporarily; Cloudflare sees connection metadata and bearer headers.
Client-encrypted notes/audio remain on the laptop. There is no independent cloud
copy or guaranteed availability/data residency. Production gates remain closed.

The start HTML is intentionally sensitive and stays ignored under `.local`.
The distribution ZIP contains no live URL/capability, recovery card, fixture
store, executable, key or runtime. To try it later, run the included installer
once and launcher again; the old temporary address is not a permanent endpoint.

The inherited modified whole-APK runner was preserved and not executed/staged.
No full historical, Gradle lint, production stack or public release gate pass is
claimed. Scope and rollback: `docs/product/STATION_FREE_REMOTE_DEMO_V1.md`.
