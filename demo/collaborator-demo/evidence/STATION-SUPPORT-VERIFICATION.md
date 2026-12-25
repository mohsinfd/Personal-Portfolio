# Station support v0.79 — bounded verification

Date: 2026-11-08, Asia/Calcutta. Synthetic local demonstration, not public release.

## Final artifact

- `0.79.0-station-support-local-demo`, version code 81.
- Package `org.nyayasaathi.prototype.solod0`; min API 26, target API 36.
- Actual Java/resources compiled: 343 classes, release DEX, non-debuggable.
- Existing demonstration certificate, v2 verified; no signing-identity migration.
- APK 1,283,112 bytes; SHA-256
  `dba647712101e356f14d686ce909e969094d02c036c3cd6a88adde742c5a7860`.
- Six permissions: existing camera/microphone/notifications/foreground-service/
  foreground-microphone plus INTERNET. Only localhost HTTP is allowed.
- No new dependency, vault schema, original capture class or legal card changed.

## Focused executable checks

1. `node tools/sandbox/verify-station-support-v1.mjs` — PASS, 85 assertions.
   Platform crypto round trip, tamper/truncation/final marker/wrong-key/payload
   binding, HTTP scope and roles, explicit acknowledgement, conflicting and
   identical retries, check-in intervals, close/revoke, exact receipt readback,
   corrupted disk detection, service restart/recovery and 24-hour expiry.
   These are individual boundary assertions, not 85 separate user journeys.
2. `node tools/sandbox/verify-station-support-browser.mjs PLAYWRIGHT_PATH` —
   PASS, 25 assertions, actual Chrome owner/supporter/recovery contexts.
   Only selected fields disclosed; invitation opening does not acknowledge;
   explicit acknowledge/contact request/check-in; offline ciphertext outbox;
   reconnect clears stale errors and transfers once; fake-device foreground
   audio; explicit stop and denied-permission message; fresh-browser recovery
   after original context closes; exact original WAV bytes downloaded; Hindi
   `lang` and rendering; no unhandled page errors. No laptop microphone used.
   Final ignored evidence: `.local/station-support-browser-e0043d1d-6d84-4ce0-af6d-eb3767d7c309`.
3. `./tools/sandbox/verify-station-transport-interop.ps1` — PASS on API 36.
   Separate synthetic test app uses the actual `EncryptedIncidentPackage` class.
   WebCrypto → Android and Android → WebCrypto, 300,087-byte multi-record Hindi
   JSON. This validates NSAE stream composition, not a production evidence
   envelope or importable incident ZIP. No production crypto source changed.
4. `./tools/sandbox/build-owner-review-apk-direct.ps1 -Collaborator -AllowPreviewSigning`
   — PASS. Identity, exact permissions, min/target SDK, release flag and v2
   signature checked by the existing builder. Metadata generated with APK hash.
5. `node tools/sandbox/verify-station-support-android-recovery.mjs PLAYWRIGHT_PATH SYNTHETIC_CARD SYNTHETIC_WAV`
   — PASS against final installed APK's actual transfer to port 8787. Android
   owner page was left before a new desktop browser loaded the native-saved card
   and recovered/downloaded the byte-identical 16,044-byte synthetic WAV.
6. `git diff --check` — PASS. No applicable root fast wrapper exists for this
   isolated spike; nearest documented direct builder/focused scripts used.
   No claim of Gradle lint, full historical regression or production gate pass.

## Actual installed app and visual checks

Final APK updated the existing headless/read-only API 36 x86_64 emulator without
uninstalling or clearing its data. Only deliberately created fictional station
sessions/files were used; no existing private vault was read. Native secure-window
flags were preserved, so private Android screenshots were not bypassed.

- Main → About → local demo → connected page. Native WebCrypto/session creation,
  encrypted notes and service receipt observed in the actual Android WebView.
- Recovery-card picker cancellation left capture disabled; successful chosen
  save enabled it. Final APK again saved a card through Android SAF.
- Parent frame now insets the WebView document above system navigation, avoiding
  clipped controls. UIAutomator bounds confirmed the resized viewport.
- Synthetic WAV chosen through SAF, encrypted/uploaded from the final APK;
  dashboard showed recording received and no queued item. Independent desktop
  recovery verified exact bytes after Android page was closed.
- Emulator was started with audio disabled; microphone was unavailable. No
  recording was claimed, and file selection remained usable. Native microphone
  permission-denial/recording acceptance on a real handset remains pending.
- English supporter and Hindi entry browser screenshots visually inspected:
  wrapping, hierarchy and actions legible. These are functional/visual checks,
  not TalkBack, WCAG, human translation or independent accessibility approval.
- Physical-device enumeration at start and completion showed no connected phone;
  only `emulator-5554`. No physical install or OEM acceptance claimed.

## Operational boundaries

Loopback-only service and separate local browser roles are real. They are not
internet-hosted supporter access or public cloud. No paid infrastructure, alert,
recipient outreach, advocate verification, rolling video or provider activation
was performed. Maximum demo retention 24 hours. No public-production readiness.

The supplied start script checks localhost without a proxy, configures adb
reverse only for exactly one attached authorized physical phone when requested,
and downloads nothing. Stop the service with Ctrl+C and remove its USB reverse
when finished. Do not uninstall or clear data to roll back. A forward-version APK
can remove the entry while preserving existing incidents.

The start script was parsed and its existing-service and missing-physical-phone
paths exercised. An IPv6 localhost timeout found in setup was corrected by using
127.0.0.1 for its local health probe. Final EN/HI About copy explicitly discloses
the optional computer connection rather than retaining the old no-network claim.
The tested APK's `classes.dex` was byte-identical after this resource-only copy
correction; the final rebuilt APK was installed and cold-launched successfully.

Scope/inventory/threats/remaining human gates are in
`docs/product/STATION_SUPPORT_SANDBOX_V1.md`. The unrelated modified
`tools/prototype/run-whole-apk-emulator-regression.mjs` was neither run nor staged.
