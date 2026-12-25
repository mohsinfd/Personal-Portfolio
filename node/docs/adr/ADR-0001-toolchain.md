# ADR-0001: Foundation toolchains and architecture dependency proposal

<!-- BEGIN NYAYA-SAATHI-ADR-METADATA -->
```json
{
  "schema_version": 1,
  "adr_id": "ADR-0001",
  "title": "Foundation toolchains and architecture dependency proposal",
  "status": "proposed",
  "created_at": "2026-07-26T01:52:23Z",
  "decision_at": null,
  "decision_owner_principal_ids": [],
  "required_approver_roles": [
    "security_lead",
    "evidence_lead",
    "platform_lead",
    "privacy_lead"
  ],
  "approval_refs": [],
  "decision_scope_sha256": "8fb7ec4f9a2a81d78cbc8b09d4ec53978c7abca34147fb4dcc33a960caf722eb",
  "spec_baseline": "ADR-BASELINE-001",
  "spec_manifest_sha256": "c9606fb3d0b413d1ff9c256a56725244ba2471ab87e88b05e21d70e3fd466e53",
  "source_sections": [
    "04 §3",
    "04 §9.2",
    "08 §4",
    "08 §7",
    "09 §6",
    "09 §21",
    "11 §16",
    "12 §4.1",
    "12 §5"
  ],
  "user_problem": "Make the fixed foundation stack reproducible and reviewable without prematurely approving architecture, consuming product dependencies, or implementing applications or infrastructure.",
  "affected_paths": [
    "package.json",
    "pnpm-lock.yaml",
    "pnpm-workspace.yaml",
    "gradle/**",
    "config/toolchains/**",
    "config/dependencies/**",
    "security/sbom/**",
    "tools/bootstrap/**",
    "tools/fnd/verify-fnd002.mjs"
  ],
  "affected_requirement_ids": [
    "G-11"
  ],
  "affected_control_ids": [
    "CMP-IP-005",
    "CMP-IP-006"
  ],
  "affected_gate_ids": [
    "GATE-ARCH-001"
  ],
  "affected_work_packets": [
    "FND-002"
  ],
  "conflicts": [],
  "alternatives": [
    {
      "option": "Wait for a patched Node 22 release instead of using 22.23.1 provisionally.",
      "benefits": [
        "Avoids the known pending security-release window."
      ],
      "failure_modes": [
        "Blocks local D0 foundation work for an unbounded publication interval."
      ],
      "migration": "Completed by the dedicated Node 22.23.2 security-upgrade PR; NODE-2026-07-PENDING-SECURITY-001 is closed as remediated."
    },
    {
      "option": "Use npm or Yarn instead of pnpm.",
      "benefits": [
        "Reduces one package-manager decision."
      ],
      "failure_modes": [
        "Departs from the fixed pnpm workspace baseline and changes lock semantics."
      ],
      "migration": "Replace packageManager, root lock, bootstrap, BOM, SBOM and acceptance evidence together."
    },
    {
      "option": "Use a different AGP, Gradle or Kotlin pairing.",
      "benefits": [
        "May adopt a newer compiler independently."
      ],
      "failure_modes": [
        "Mixing AGP 9.3 with an untested Kotlin family may create unsupported build behavior."
      ],
      "migration": "Reopen GATE-ARCH-001 and rerun complete Windows/Linux bootstrap and Android compatibility qualification."
    },
    {
      "option": "Use OpenTofu instead of Terraform.",
      "benefits": [
        "Avoids Terraform BUSL-1.1."
      ],
      "failure_modes": [
        "Contradicts the fixed Terraform baseline without a superseding architecture decision."
      ],
      "migration": "A new approved ADR must replace the fixed baseline and all provider locks."
    },
    {
      "option": "Use Room 3 instead of Room 2 with SQLCipher.",
      "benefits": [
        "Adopts the newer Room generation."
      ],
      "failure_modes": [
        "SQLCipher integration is not yet established for the selected profile."
      ],
      "migration": "Keep Room 2.8.4 until GATE-CRYPTO-001 and a compatibility test approve a replacement."
    },
    {
      "option": "Use the platform MediaCodec and MediaMuxer path instead of Media3 1.10.1.",
      "benefits": [
        "Reduces one Android dependency."
      ],
      "failure_modes": [
        "The platform fallback must still prove fragmented chunk boundaries and evidence invariants."
      ],
      "migration": "GATE-MEDIA-001 tests Media3 candidate 1 first and uses the platform path only if it fails."
    },
    {
      "option": "Implement HPKE or Argon2id directly.",
      "benefits": [
        "Avoids third-party code."
      ],
      "failure_modes": [
        "Custom cryptographic primitives and protocols are forbidden and unsafe."
      ],
      "migration": "Qualify Tink HPKE and a maintained pure-Java Argon2id implementation under GATE-CRYPTO-001."
    },
    {
      "option": "Build custom messaging instead of Matrix.",
      "benefits": [
        "Controls every server and client detail."
      ],
      "failure_modes": [
        "Creates an unacceptable custom E2EE and device-session burden."
      ],
      "migration": "Keep messaging disabled unless Matrix or a separately approved standards-based alternative passes GATE-REALTIME-001."
    },
    {
      "option": "Use managed calls/PSTN instead of self-hosted LiveKit and coturn.",
      "benefits": [
        "Reduces infrastructure operations."
      ],
      "failure_modes": [
        "Introduces provider, location, identity and recording risks and conflicts with no-PSTN boundaries."
      ],
      "migration": "Requires new provider, privacy, telecom, threat and architecture decisions."
    },
    {
      "option": "Select an external identity SaaS now.",
      "benefits": [
        "May reduce authorization-server operations."
      ],
      "failure_modes": [
        "Creates an external processor and protocol choice before GATE-AUTH-DESIGN-001."
      ],
      "migration": "No provider or social-login SDK is selected; unresolved auth dependencies remain explicit deferred records."
    },
    {
      "option": "Use a third-party CycloneDX generator package.",
      "benefits": [
        "Provides broad ecosystem integrations."
      ],
      "failure_modes": [
        "Adds a bootstrap dependency and nondeterministic metadata before recurring FND-008 automation exists."
      ],
      "migration": "FND-002 uses a standard-library deterministic generator; FND-008 may replace it after review."
    }
  ],
  "decision": "Propose the exact repository-local toolchain and dependency inventories recorded by FND-002, while keeping ADR-0001 proposed, every product dependency unconsumed, and GATE-ARCH-001 blocked for four vacant specialist roles.",
  "rationale": "Exact hashes, locks and deterministic acceptance make the fixed stack reviewable without treating a technical inventory as architecture, licence, security, privacy or evidence approval.",
  "safety_impact": "No field behavior or real-person use is enabled; every user-facing and production path remains absent.",
  "legal_content_impact": "No legal proposition, approved notice or open-source legal approval is created; licence entries are factual inventory pending competent review.",
  "privacy_impact": "Only D0 public development metadata is processed; proposed processors and network behavior remain disabled.",
  "evidence_impact": "The foundation SBOM and proposal SBOM are explicitly not release SBOMs and do not qualify evidence formats.",
  "security_impact": "Node 22.23.2 replaces the expired provisional pin using independently verified signed checksums; production security, crypto, auth, media, realtime and cloud choices remain separately gated.",
  "play_policy_impact": "No Android application, APK, Play Console action or targetSdk release claim exists.",
  "permissions_impact": "No device or repository permission is added.",
  "data_retention_impact": "No personal data or product data store exists; only deterministic public metadata is retained.",
  "provider_external_effect_impact": "Read-only official registry queries and repository-local downloads occur; no provider account, credential, plan, apply, server, container or deployment exists.",
  "contracts_migrations": [
    "Add closed FND-002 BOM, bootstrap-evidence and gate-review schemas.",
    "Add exact pnpm, Gradle wrapper and Terraform required_providers-only locks.",
    "Add deterministic foundation and architecture-proposal CycloneDX documents."
  ],
  "tests": [
    "node tools/fnd/verify-fnd002.mjs",
    "powershell -NoProfile -ExecutionPolicy Bypass -File tools/bootstrap/bootstrap.ps1",
    "tools/bootstrap/bootstrap.sh",
    "node tools/wave0/verify-wave0.mjs --require-clean"
  ],
  "rollout": "Merge implementation, immutable platform evidence and final state through the three exact FND-002 branches; do not consume proposed dependencies.",
  "rollback": "Revert FND-002 merge commits and delete ignored repository-local tool/cache directories; no user, provider, cloud or production state exists.",
  "supersedes": [],
  "residual_risks": [
    "A later Node 22 security release still requires a new atomic pin/hash/BOM/SBOM/bootstrap update.",
    "Temurin 21.0.12+8 was incomplete for Windows at the research cutoff.",
    "Terraform BUSL, Synapse dual licensing, MinIO AGPL and all notice obligations lack competent legal review.",
    "No specialist role required by GATE-ARCH-001 is appointed.",
    "Proposed dependency vulnerability snapshots are bounded research, not recurring SCA."
  ],
  "unresolved_questions": [
    "Which exact Matrix Android AAR and embedded Rust commit will pass interoperability review?",
    "Which authorization-server and conformance dependencies satisfy GATE-AUTH-DESIGN-001?",
    "Do all proposed services and quotas exist in both Mumbai and Hyderabad under later provider verification?"
  ]
}
```
<!-- END NYAYA-SAATHI-ADR-METADATA -->

## Status and authority

This record is **PROPOSED**. It is governed by `ADR-BASELINE-001` and the
immutable specification manifest
`c9606fb3d0b413d1ff9c256a56725244ba2471ab87e88b05e21d70e3fd466e53`.
The research cutoff is 2026-07-26. Nothing here is security, privacy,
evidence, platform, legal, provider, pilot, production or release approval.

## Exact foundation toolchains

| Tool | Pin | Integrity/qualification boundary |
|---|---:|---|
| Node.js | 22.23.2 | Windows/Linux hashes from PGP-signed SHASUMS; prior provisional exception closed |
| Corepack | 0.35.0 | npm SRI and SHA-256 pinned |
| pnpm | 11.4.0 | exact packageManager SRI; frozen/offline root lock |
| Eclipse Temurin | 21.0.11+10 | newest common complete Windows/Linux Java 21 CPU at cutoff |
| Gradle wrapper | 9.5.0 | distribution and wrapper-JAR SHA-256 pinned |
| Android Gradle Plugin | 9.3.0 | root `apply false`; built-in Kotlin line, no module |
| Terraform | 1.15.8 | Windows/Linux signed checksum publication; no plan/apply configuration |
| AWS provider | 6.56.0 | required_providers-only lock for windows_amd64/linux_amd64 |

Temurin 21.0.12+8 had a Linux x64 JDK but no Windows x64 JDK in the official
release assets at cutoff; silent mixed CPU levels are forbidden. AGP 9.3.0,
Gradle 9.5.0 and the AGP built-in Kotlin/KGP 2.2.10 line are one compatibility
proposal. `org.jetbrains.kotlin.android` is not separately applied.

## Proposed runtime inventory

`config/dependencies/proposed-runtime-bom.json` is the exact review inventory.
It covers Android/Compose, Room 2/SQLite/SQLCipher, CameraX, WorkManager,
Media3 1.10.1, OkHttp, Tink and Argon2 candidates; Node/TypeScript web and API
libraries; JOSE/OAuth/WebAuthn and explicit auth deferrals; Matrix Rust/JS and
an unresolved Android AAR; LiveKit clients/server; coturn; PostgreSQL, Valkey
and the local object emulator. No application manifest imports any item.

The proposal selects TypeBox 1.3.8 with
`@fastify/type-provider-typebox` 6.1.0 and does not mix the legacy
`@sinclair/typebox` family. Android remains minSdk 26. No production
targetSdk claim is made.

## Compatibility, integrity and signatures

- All bootstrap URLs are exact and HTTPS; mutable `latest` URLs are research
  sources only and never an executed artifact URL.
- Node artifact hashes were independently checked against its PGP
  clear-signed publication and the official release-key fingerprint.
- Temurin release asset digests, Gradle distribution/wrapper digests,
  npm SRI, Maven POM SHA-256, HashiCorp signed checksum coordinates and OCI
  index plus linux/amd64 child digests are recorded.
- The root pnpm lock has no feature packages or lifecycle scripts. Gradle has
  no Android module. Terraform has only `required_providers`.
- Every upgrade reopens integrity, licence, maintenance, native-code,
  network and affected specialist gates.

## Licence and vulnerability limitations

MIT, Apache-2.0, BSD-3-Clause, PostgreSQL and GPL-with-Classpath candidates are
inventoried without approval. Terraform is BUSL-1.1. Synapse is recorded as
AGPL-3.0-or-later/commercial dual licensed; MinIO is AGPL-3.0-only. SQLCipher
and all transitive notice obligations require competent open-source legal
review. No approved notice is created.

The original cutoff snapshot recorded the announced Node 22 security window.
Node 22.23.2 closes `NODE-2026-07-PENDING-SECURITY-001` using the official
2026-07-29 signed security release. This is bounded remediation, not permanent
safety, specialist security approval, or recurring SCA; FND-008 remains
responsible for automation.

## Data, network and native-code behavior

FND-002 processes D0 public development metadata only. Downloads contact only
enumerated official hosts. No server, container or provider runs. Proposed
JNI/native/Rust/WebRTC/media/SQLCipher behavior is marked in the BOM and
remains disabled. No processor inventory effect is asserted before a later
authorized implementation.

## Architecture proposals requiring GATE-ARCH-001

The admin web and admin API are separate services and origins. mTLS precedes
OIDC SSO plus hardware WebAuthn. They use separate ALBs, certificates, WAF,
tasks, logs, secrets, pipelines and database roles; staff have no standing
evidence access. Admin outage must not disable offline guidance, capture,
evidence upload, alerts or privacy requests.

Matrix Synapse is proposed on dedicated two-AZ Mumbai Fargate with separate DB
role, encrypted bucket, KMS key and secrets. Federation, public registration,
room discovery and port 8448 are disabled. Matrix stores ciphertext/events and
metadata, not E2EE plaintext.

LiveKit is proposed on a separate two-AZ Mumbai ECS/EC2 host-network plane:
443→7880 signalling, 7881 TCP and 7882 UDP mux; UDP 50000–60000 is disabled
when mux is used. It has separate Valkey and no egress recording,
transcription, SIP or PSTN. coturn uses hardened two-AZ EC2, 3478 UDP/TCP,
5349 TLS and relay 49152–65535, ten-minute HMAC credentials, SSM only and
bounded drain semantics without a false seamless-continuity claim.

Mumbai (`ap-south-1`) is proposed primary and Hyderabad (`ap-south-2`) DR.
No provider service, quota, extension, RTO/RPO, backup, KMS or erasure claim is
made until separately verified.

Android media candidate 1 is Media3 `FragmentedMp4Muxer` 1.10.1. Candidate 2
is platform MediaCodec/MediaMuxer only if candidate 1 fails. FFmpeg,
GStreamer, forked muxers and home-grown codecs are excluded. Proposed profiles:

- `phase1-audio-v1`: AAC-LC mono, 48 kHz, 64 kbit/s target;
- `phase1-avc-aac-v1`: AVC Baseline L3.1, 1280×720, 24 fps, 900 kbit/s
  target/1.2 Mbit/s ceiling, no B-frames, 4-second IDR, matching audio;
- `phase1-avc-low-v1`: AVC Baseline L3.0, 854×480, 24 fps, 500 kbit/s
  target/700 kbit/s ceiling, matching IDR/audio;
- 1 MiB normal target, 4 MiB early close, 8 MiB hard ceiling, 5-second
  duration ceiling.

No profile has passed OEM, kill-offset, endurance, decoder, byte-split or
evidence-integrity qualification.

## Approval boundary

GATE-ARCH-001 stays `BLOCKED_EXTERNAL` until actual Security Lead, Evidence
Lead, Platform Lead and Privacy Lead decisions are recorded. All four roles
are vacant. Valid human outcomes are `approved`, `rejected` or
`changes_required`.

GATE-MEDIA-001, GATE-CRYPTO-001, GATE-AUTH-DESIGN-001,
GATE-REALTIME-001, GATE-CLOUD-001 and every pilot/production/release gate
remain separate and blocked.
