# Project Nyaya Saathi

Project Nyaya Saathi is a public-interest civilian safety, legal-information,
and evidence-preservation project for Delhi NCT and Greater Mumbai. Its mission
is to reduce the procedural and evidentiary power imbalance between civilians
and coercive state authority.

The complete civilian product is permanently free. The project does not use
advertising, sell data or leads, charge referral fees, rank lawyers for payment,
or reserve safety functions for paying users.

## Current implementation status

This repository contains the immutable Version 1.0 specification, Wave 0
governance controls, the repository foundation, and the FND-002 reproducible
foundation toolchain/BOM proposal. It does not yet contain an Android
application, web application, API, infrastructure implementation, production
workflow, provider integration, approved legal-content bundle, deployment, or
release artifact. Product/runtime dependencies in the proposal BOM are not
installed or consumed.

Later work may begin only as an individually identified work packet whose
dependencies and gates are satisfied. A directory name in this repository does
not mean that its component has been implemented or approved.

## Legal and emergency boundary

Project Nyaya Saathi provides general legal information and personal-safety
support. It does not provide individual legal advice or replace an advocate.
It is not affiliated with a government, court, police force, the Ministry of
Home Affairs, or 112. It is not an emergency-dispatch service and does not
guarantee an advocate response, evidence admissibility, or a particular legal
outcome.

Engineering must not invent legal propositions, citations, translations, or
scripts. Until the applicable legal workflow supplies approved signed content,
tests may use only conspicuous synthetic fixtures marked `NOT LEGAL CONTENT`.

## Repository map

```text
apps/
  android/                 Native Android client boundary
  pwa/                     Public responsive web boundary
  admin/                   Privileged web console boundary
services/
  core-api/                Public API boundary
  admin-api/               Staff-only API boundary
  evidence-worker/         Evidence finalization boundary
  notification-worker/     Notification adapter boundary
  privacy-worker/          Privacy and retention boundary
  content-publisher/       Reviewed-content publishing boundary
  realtime-bootstrap/      Realtime provisioning boundary
config/realtime/           Reviewed realtime configuration boundary
packages/
  api-contracts/           Shared API contracts
  content-schema/          Reviewed-content schemas
  crypto-test-vectors/     Cryptographic test vectors
  design-tokens/           Shared design tokens
  test-fixtures/           Deterministic synthetic fixtures
infra/terraform/
  admin-plane/             Future privileged-plane infrastructure boundary
  realtime/                Future realtime infrastructure boundary
ops/runbooks/              Operational procedures
security/threat-models/    Threat models and abuse cases
docs/spec/                 Immutable governing specification packet
docs/adr/                  Approved architecture and governance decisions
legal/approved-notices/    Empty until separately approved legal artifacts exist
compliance/                Machine-readable gates and assurance registers
qa/                        Verification manifests and evidence
tools/                     Repository verification and governance tools
release/                   Deny-all release schema during the foundation phase
```

FND-001 retains otherwise empty leaf directories with zero-byte `.gitkeep`
files. The sole file permitted under `legal/approved-notices/` at this stage is
its empty structural `.gitkeep`; it is not legal content or an approval claim.

## Immutable specification

The adopted Version 1.0 packet lives unchanged in
[`docs/spec/`](docs/spec/). Its manifest is
[`docs/spec/SHA256SUMS.txt`](docs/spec/SHA256SUMS.txt), whose SHA-256 is:

```text
c9606fb3d0b413d1ff9c256a56725244ba2471ab87e88b05e21d70e3fd466e53
```

[`docs/adr/ADR-BASELINE-001.md`](docs/adr/ADR-BASELINE-001.md) records adoption.
Do not edit `docs/spec/` to implement a work packet or correct an issue
citation. Baseline changes require a superseding approved decision, a new
manifest, and review of `GATE-BASELINE-001`.

## Control and gate model

Work is controlled by [`compliance/build-state.yaml`](compliance/build-state.yaml)
and the related registers. Canonical states include `READY`, `IN_PROGRESS`,
the three blocked states, `FAILED`, `APPROVED`, `DONE_EVIDENCED`, and
`SUPERSEDED`.

A work packet may start only when its dependencies and gates permit it. A
human approval is valid only for its recorded scope and roles. Missing legal,
privacy, security, evidence, provider, store, pilot, or production approval is
a hard stop; code and Markdown cannot manufacture that authority.

The private repository currently operates under the approved, temporary
solo-private-repository exception because GitHub Free does not enforce branch
protection on this private repository. The exception does not claim that
remote protection exists. It requires bounded branches, clean verification,
CODEOWNERS, no history rewriting, and fail-closed production boundaries.

## Verification available now

From the repository root:

```powershell
& tools/bootstrap/bootstrap.ps1
node tools/fnd/verify-fnd002.mjs
node tools/fnd/verify-fnd001.mjs
node tools/wave0/verify-wave0.mjs --require-clean
powershell -NoProfile -ExecutionPolicy Bypass -File tools/github/verify-wave0-hosted.ps1 -SoloPrivateException
git fsck --full --strict
```

On Ubuntu 24.04 x64:

```sh
tools/bootstrap/bootstrap.sh
tools/bootstrap/bootstrap.sh --offline
```

The bootstrap installs only beneath ignored `.tools/` and `.cache/`
directories. It never performs an administrator/global install, starts a
service, pulls an OCI image, configures a provider, or runs Terraform
plan/apply.

Node 22.23.2 is the repository-local runtime. Its Windows and Linux artifacts
are pinned to hashes from the official PGP-signed checksum publication. The
expired `NODE-2026-07-PENDING-SECURITY-001` exception is closed as remediated;
that closure is not specialist security approval and does not authorize an
internet-facing process, real data, a pilot, distribution, production, or
release eligibility.

While an authorized FND-001 branch is active, hosted verification also requires
its exact name:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools/github/verify-wave0-hosted.ps1 -SoloPrivateException -ExpectedTaskBranch "fnd/FND-001-repository-foundation"
```

FND-002 uses the same hosted boundary with only one of its exact recorded
branches:

```powershell
powershell -NoProfile -ExecutionPolicy Bypass -File tools/github/verify-wave0-hosted.ps1 -SoloPrivateException -ExpectedTaskBranch "fnd/FND-002-toolchain-bom"
```

The architecture material in FND-002 is an approval packet only. ADR-0001
remains proposed, GATE-ARCH-001 remains blocked and all proposed product
dependencies remain unconsumed until separately reviewed.

These commands verify foundation controls only. They are not evidence that an
application, legal corpus, provider, cloud environment, pilot, or release is
ready.

## Prohibited inputs and effects

Do not add:

- secrets, credentials, production keys, or provider tokens;
- real personal data, real incidents, evidence, contacts, or realistic
  personal-data fixtures;
- invented or unapproved legal propositions, citations, scripts, notices, or
  translations;
- a production provider, recipient, deployment, environment, or release
  artifact;
- application or infrastructure code outside an expressly ready work packet.

See [`CONTRIBUTING.md`](CONTRIBUTING.md) and [`AGENTS.md`](AGENTS.md) before
proposing any change.
