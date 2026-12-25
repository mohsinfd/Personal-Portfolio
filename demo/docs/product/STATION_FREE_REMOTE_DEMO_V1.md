# Free remote station-support demonstration

Owner direction, 2026-11-08: “go on with next”, then “anything free locally?”
following remote supporter/recovery access. Continue the synthetic demonstration
using the owner's computer and a temporary free Cloudflare Quick Tunnel. No AWS
account, paid resource, production service or real recipient outreach is created.
This is a technical spike; no independent professional gate is marked approved.

## Fixed contract

- Default local service remains loopback-only and behaves as v0.79. An explicit
  free-demo launcher starts a hash-pinned cloudflared child process, obtains its
  exact HTTPS trycloudflare.com origin, then starts a separate loopback server
  and synthetic data directory. No LAN listener, firewall rule, Windows service,
  automatic startup, account or persistent public domain is configured.
- Cloudflare is an additional transport provider for this synthetic spike.
  It terminates HTTPS and can see IP/request metadata, opaque bearer tokens and
  ciphertext. Private notes/audio are encrypted before transit. This does not
  establish Indian data residency or production processor/privacy approval.
- A new random 256-bit demo-start capability is required to create sessions in
  remote mode. It travels in a fragment, is removed immediately, stays in client
  RAM and is sent only as a request header. Plain root access cannot create a
  session. Supporter/recovery capabilities still authorize only their own roles.
- The server accepts only the configured exact public origin and expected local
  proxy Host. It does not derive trust from arbitrary forwarded-host headers.
  In remote mode, request Origin is mandatory for writes. Existing bounds,
  ciphertext receipts, NSAE format and 24-hour synthetic retention are unchanged.
- The launcher writes a private owner-start HTML file (explicit start link),
  separate from a capability-free status JSON file. It does not print, log or
  automatically copy secrets. It owns only its child process and stops both
  server and tunnel on exit or after two hours. Stale status never proves a live
  service; the client checks connection and shows last-confirmed state on failure.
- Android's new optional entry accepts only HTTPS random trycloudflare.com demo
  start links with the bounded fragment. It requires explicit synthetic-use
  confirmation, keeps the address in RAM, pins the WebView to that exact origin,
  cancels SSL errors and blocks redirects/subresources to other origins. No
  additional permission, SDK, vault bridge or private incident access is added.
- Remote copy says temporary laptop-hosted demo, not cloud backup. Saved
  ciphertext is on the laptop. Laptop sleep/disconnect/tunnel exit removes remote
  access; stopping/restarting a Quick Tunnel changes its URL. Cards include the
  current service origin as a convenience, never automatically redirect. Private
  recovery remains possible on the same laptop's local page with the saved card.
- Links are explicitly revealed; sending them remains the owner's choice. No
  email, SMS, advocate, automatic escalation or new personal data is introduced.

## Verification and rollback

Test absent/wrong start capability, wrong Origin/Host, local-mode compatibility,
existing sessions and records, invitation opening vs acknowledgement, independent
owner/supporter/recovery HTTPS browsers, exact audio recovery, URL-fragment
removal, connection interruption, child-process shutdown and expiry. Use only
synthetic notes/audio. Test Android endpoint validation against non-HTTPS,
userinfo, wrong ports/paths, lookalike hosts and arbitrary fragments; build APK.
Install only if one authorized physical phone is connected; emulator evidence is
reported separately. No full regression or public-production acceptance implied.

Rollback: stop the launcher to end external reachability; use the old local mode
or a forward-version app without the entry. Do not uninstall, clear vaults or
delete original records. Keep the user's modified whole-APK runner untouched.

Runtime delta: cloudflared 2026.10.7 Windows x64 CLI, Apache-2.0; pinned official
release SHA-256 in `config/dependencies/station-demo-tunnel.json`. No application
npm/Android SDK dependency added. Provider activation is ephemeral and explicit,
not a change to the production provider/host registers, which remain denied.

Sources checked 2026-11-08:
- https://developers.cloudflare.com/tunnel/get-started/quick-tunnels/
- https://github.com/cloudflare/cloudflared/releases/tag/2026.10.7
- https://github.com/cloudflare/cloudflared/blob/2026.10.7/LICENSE
