# Contributing to Project Nyaya Saathi

Every contribution must preserve the project’s safety, truthfulness, privacy,
evidence-integrity, and non-deception boundaries. Read `AGENTS.md`, document
00, the complete numbered documents named by the work packet, linked controls,
and applicable ADRs before editing.

## One work packet per issue and pull request

One GitHub issue and one primary pull request normally implement one named work
packet. The issue and PR title or body must include:

- the exact task ID;
- every linked requirement, control, gate, and exception ID;
- the adopted baseline ID and manifest SHA-256;
- declared data classes, permissions, and external effects;
- required evidence and human-review roles;
- an executable rollback.

Do not combine unrelated cleanup, formatting, dependency upgrades, or later
work packets. A post-merge governance-only evidence PR is permitted when the
primary merge commit cannot be known before merge.

The only non-work-packet execution classes are closed, separately governed
exceptions. `governance_exception` is limited to the exact registered
exception, approval, branch, and path set. `solo_d0_prototype` requires a
separately authorized `PROTO-ACT-*` record; an unknown or merely proposed
activity must fail validation. Neither class may claim a canonical packet
complete or a gate satisfied.

## Bounded paths and stop-on-expansion

Treat the issue’s allowed paths as a closed allowlist and its prohibited paths
as hard stops. Before staging, compare every changed path to that envelope.

If completion requires an unlisted path, dependency, permission, data field,
provider, external call, behavioral choice, or production effect, stop. Record
a precise decision request and obtain a human task-envelope amendment before
continuing. Do not hide scope expansion in generated files, fixtures, an ADR,
or a reviewer comment.

## Branch and history safety

- Start from clean, synchronized `main`.
- Use the exact bounded task branch recorded in `compliance/build-state.yaml`.
- Never commit directly to `main`.
- Never force-push, rebase published project history, amend an existing
  governed commit, squash away evidence, rewrite history, or delete `main`.
- Do not bypass a required check or weaken a gate to obtain a merge.
- Stage only the current work packet’s files.

Under the temporary solo-private-repository exception, procedural discipline
does not become equivalent to enforced GitHub protection. CODEOWNERS must stay
committed, verification must pass before merge, and the repository must remain
private.

## Data, secrets, and fixtures

Never commit:

- credentials, API keys, tokens, signing material, recovery secrets, or
  production configuration;
- real names, phone numbers, email addresses, locations, incident narratives,
  media, evidence, legal requests, or provider callbacks;
- realistic personal-data fixtures that could be mistaken for a real person
  or destination;
- copied production data in a lower environment.

Fixtures must be deterministic, obviously synthetic, use only the declared
data class, and avoid deliverable phone numbers or addresses. Legal-content
fixtures must be conspicuously marked `NOT LEGAL CONTENT`; that label does not
authorize a substantive legal proposition.

## Legal-content boundary

Do not write, translate, correct, approve, or publish a legal proposition,
citation, rights script, remedy route, approved notice, recording-law
conclusion, or current-order statement in an engineering PR.

Production legal content may come only from the human review and signing
workflow in the governing specification. A missing approved Legal Content
Object is a gate, not an invitation to fill the gap with model output, common
knowledge, search results, or a plausible placeholder.

Operational ownership by `@mohsinfd` under the solo exception does not appoint
that account to vacant Legal, Security, Privacy, Evidence, Safety,
Accessibility, Platform, QA, Advocate Operations, or other specialist
approval roles.

## Testing and evidence

Run narrow verification first, then every wrapper named by the task. The PR
must report:

- the exact command and exit status;
- exact check or test count;
- skips, quarantines, absent services, and environmental limitations;
- negative and failure cases;
- artifact paths and digests where required;
- the tested commit and branch;
- remaining gates and residual risks.

A skipped, filtered, mocked-only, or unavailable check is not a pass. Do not
change an expected result, delete a fixture, or weaken an assertion merely to
make the suite green.

`DONE_EVIDENCED` requires merged output, an immutable merge reference, and the
required verification evidence on synchronized `main`.

## Exception termination

The Wave 0 solo-private-repository exception terminates immediately at the
earliest of:

1. a second collaborator receiving repository access;
2. work beginning on `FND-004`;
3. any production credential, provider, or deployment being introduced; or
4. `2026-10-25T00:00:00Z`.

It also continues to forbid production workflows, release artifacts, real user
data, approved legal content, a pilot, and Wave 2. If any termination condition
is met or the exception state is no longer `APPROVED`, stop foundation work and
record the applicable blocked state. Do not purchase a plan or make the
repository public without a new human decision.

The solo D0 prototype exception is an additional permission overlay, not a
work packet. It expires no later than `2026-10-25T00:00:00Z` and terminates on
any condition recorded in `qa/governance/prototype-policy.json`. After expiry,
revocation, or termination, no prototype activity may run or merge. Every
future runnable activity must retain the persistent
`INTERNAL SYNTHETIC PROTOTYPE — NOT FOR REAL-WORLD USE` warning, D0-only data
guard, runtime expiry, and default-deny egress. No activity is authorized by
the lane's existence alone.

`NODE-2026-07-PENDING-SECURITY-001` is closed as remediated by the exact
repository-local Node 22.23.2 security-release pins and successor acceptance
evidence. The closure is not specialist security approval. Public Node
exposure, real data, production credentials, providers, pilot use,
distribution, and release claims remain prohibited.

## Pull-request content

Use `.github/pull_request_template.md`. Explain:

- bounded outcome and source requirements;
- behavior and failure boundaries;
- data, permissions, providers, and logging exclusions;
- contracts or migrations, including an explicit “none”;
- verification commands, counts, skips, and evidence;
- rollout, rollback, and human reviews;
- remaining blockers and residual risk.

The Project Owner may merge a solo-exception foundation PR only after every
required check passes. Specialist approval remains unavailable unless a
separate, valid appointment and approval record exists.

## ADR and conflict declaration

Every PR must retain and complete the machine-readable ADR governance block
in `.github/pull_request_template.md`. All repository paths are governed:

- use `adr_disposition: required` for a material decision and link a scoped,
  approved ADR with valid immutable human approval evidence;
- use `adr_disposition: none` only for faithful implementation of an exact
  approved contract or evidence/state bookkeeping, with a specific rationale
  and every material-change answer false;
- set `conflicts_detected: true`, link a durable decision request, return
  `BLOCKED_SPEC`, and stop the affected implementation when a material
  conflict remains.

Do not treat `ADR-BASELINE-001` as blanket approval for later material change.
Do not use the solo-private repository ADR as product, architecture, legal,
privacy, security, evidence or production authority. Approved ADRs,
completed-packet evidence, existing approval artifacts and `docs/spec/**` are
immutable under ordinary PR validation.
