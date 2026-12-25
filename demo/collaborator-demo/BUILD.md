# Reproduce the private collaborator APK

Use PowerShell 7 from this repository. The pinned direct builder uses Android
SDK/build-tools 36.0.0, the API 36 platform and the pinned Java runtime in this
repository or its existing sibling nyaya-saathi tool repository. It does not
download dependencies or require Gradle network/bootstrap work.

    ./tools/sandbox/build-owner-review-apk-direct.ps1 -Collaborator -AllowPreviewSigning

Outputs go to collaborator-demo/latest. The explicit preview-signing switch
uses the existing demo certificate so old demo installs can update. It does
not turn that key into a production identity.

For an independently supplied key, omit AllowPreviewSigning and supply all:

- NYAYA_COLLABORATOR_KEYSTORE
- NYAYA_COLLABORATOR_KEY_ALIAS
- NYAYA_COLLABORATOR_STORE_PASSWORD
- NYAYA_COLLABORATOR_KEY_PASSWORD

Keep signing material outside Git. A different certificate normally cannot
update the current app: resolve identity/migration before sending that APK.
No certificate rotation or production signing ceremony is performed here.
An external keystore was not available for acceptance testing of that branch.

The builder compiles the actual Java/resources, uses release DEX mode, signs
and verifies v2, checks package/version, checks the exact permission inventory
and rejects an unexpected debuggable APK. It writes SHA-256 and certificate
metadata. Repeating unchanged inputs with the same key should be byte-identical.
The Gradle release variant is opt-in with NYAYA_COLLABORATOR_RELEASE=true and
produces unsigned output; the direct builder is the validated signing path here.

Focused checks, on the repository's synthetic emulator in foreground user 0:

    ./tools/sandbox/verify-collaborator-demo-v1.ps1
    ./tools/sandbox/verify-next-visit-v1.ps1
    node tools/sandbox/verify-practical-live-use-v1.mjs

The PDF harness installs a separate synthetic-test package, never modifies the
Nyaya Saathi vault and writes only synthetic fixture output. It requires user 0
in the foreground and refuses physical device serials. Resource/privacy wiring
checks are source assertions, not a substitute for device-lock UI testing.

The next-visit harness also uses a separate synthetic-only package/UID. It compiles
the actual production classes and tests codec/reducer limits, schema compatibility,
Android encrypted-store reload and stale-write rejection, real incident packaging
and the whole-vault archive round trip. It does not modify the Nyaya Saathi vault.
Its count includes a truncation test for each prefix of a fixed sample note; these
are not hundreds of independent user journeys.

Do not run the unrelated modified whole-APK runner as part of this handoff.
The existing host Gradle loopback/socket issue is not treated as a passing
Gradle, lint, connectedCheck or complete historical acceptance run.

For the isolated USB/local demonstration, start the service with
`./sandbox/station-support/start-demo.ps1`; add `-ConnectDevice` to configure
exactly one attached physical phone. Setup and scope are documented in
`sandbox/station-support/README.md`. The APK does not embed the service.

Focused station-support checks:

    node tools/sandbox/verify-station-support-v1.mjs
    node tools/sandbox/verify-station-support-browser.mjs ABSOLUTE_PATH_TO_INSTALLED_PLAYWRIGHT
    ./tools/sandbox/verify-station-transport-interop.ps1

The browser verifier uses installed Chrome and a synthetic fake microphone. The
interop harness installs a separate emulator-only test identity and uses actual
Android transport classes. It does not read any user's private incident store.

After building, package the APK, loopback service, setup guide and verification:

    ./tools/sandbox/package-station-support-demo.ps1

The ZIP includes a generated file-hash manifest and excludes synthetic recovery
cards, test stores, signing keys and runtime dependencies. Node and adb are supplied
by the demo computer, not bundled inside the APK or distribution ZIP.

For v0.80's free temporary connection, run the included pinned installer once,
then `./sandbox/station-support/start-free-demo.ps1`. The Android app can use the
generated private owner-start link over HTTPS without USB. Setup, provider data
exposure, lifetime and limitations are in `sandbox/station-support/README.md`.

Focused additional checks:

    node tools/sandbox/verify-station-demo-endpoint.mjs
    node tools/sandbox/verify-station-free-remote.mjs ABSOLUTE_PATH_TO_INSTALLED_PLAYWRIGHT

The remote verifier requires the explicit free launcher already running and uses
its ignored private start file. It creates fictional sessions over actual public
HTTPS. It does not disable certificate validation or send anyone an invitation.
