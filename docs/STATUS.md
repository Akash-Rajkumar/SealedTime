# STATUS (updated: 2026-12-26 23:42 IST by Person A)
H used (A/B): 1/0 of 36   Time left (last stated, per person): A 35 h; B 28 focused h @ H0.17   Contract version: 3.12
Current phase: P1   Last gate passed: G0 (merge 59b2730879b4ca676bc8fadf9327774a8b350f9a)   Tags: v1.0-core N
Cuts applied (from §4.5): none     Tier 2 decision: none

| Phase | State (todo/doing/done) | Owner | Branch | Merged? |
|---|---|---|---|---|
| P0 | done | Person A | PersonA/skeleton -> main (`59b2730879b4ca676bc8fadf9327774a8b350f9a`) | Y |
| P1 | doing | Person A | PersonA/p1-foundations | N |

Routes implemented (#): 1, 2, 3, 4, 5, 7, 8, 11, 13, 14, 19, 20, 22, 23, 27, 31, 32, 34, 35, 36, 41   Still 501: 6, 9-10, 12, 15-18, 21, 24-26, 28-30, 33, 37-40, 42-44
Pages done: none               Pages shell-only: /, /auth, /app, /app/exams, /app/exams/:id, /app/exams/:id/mission, /app/exams/:id/seal, /app/exams/:id/attack-lab, /app/exams/:id/custody, /app/exams/:id/verify, /app/exams/:id/report, /app/setter/:examId, /app/custodian/:examId, /app/centre/:examId, /app/centre/:examId/offline, /app/centre/:examId/print/:run, /app/centre/:examId/viewer/:run, /verify/:examId, /c/:token, /security, /demo, /app/settings
Open CCRs: CCR-6 (Q1)   Decisions: CCR-1 (Q2), CCR-2 (Q4), CCR-3 (Q6), CCR-4 (Q7a), CCR-5 (Q7b), CCR-7 (Q3, impl pending), CCR-8 (Route #3), CCR-9 (Route #8), CCR-10 (Route #31), CCR-11 (Route #32), CCR-12 (Route #36), CCR-13 (Route #27), CCR-14 (Routes #34/#35)
Paper artifacts captured: none Missing: none
Known issues: BLOCKED P1-A (`custody-append core`, Route #6 `POST /exams`, Route #9 `POST /exams/:id/open-collection`, and G1): CCR-6 (Q1 — client-signed custody subjects and Beacon deployment/API); CCR-7/Q3 approved (implementation pending); staging PostgreSQL verification of `0002_demo_tamper_rpc.sql` performed by Person B on `SealedTime-Staging`, while broader API live integration remains unverified             Parking Lot: see below
Next 3 tasks: 1) Resolve CCR-6 (Q1) §6.6 signature formats 2) Complete remaining Q1-blocked P1-A routes (#6, #9) + custody-append core once CCR-6 is resolved 3) Run G1 gate (`routes 1-9 smoke; crypto tests pass`) with Person B

## CCRs (per §15.2)

Note on time fields: per `docs/MASTER_PROMPT.md` §15.2, `Time: <H>` in each CCR header is the project-clock timestamp when raised (`H0.17`, `H1.0`), `Time cost` is the estimated schedule impact (`0 min`), and `H used (A/B)` above is the separate actual-hours-used ledger.

```
CCR-1: Q2 — verifyChain(entries) verification scope   Raised by: A/B   Time: H0.17
Problem: §6.9 did not state whether verifyChain(entries) also verifies Ed25519 signatures.
Proposed change (exact routes/fields): packages/crypto verifyChain(entries) checks sequence ordering, previous-hash links, and recomputed entry hashes; callers verify signatures.
Impact on A/B: Aligns crypto helper and API/UI callers on chain vs signature responsibility.
Time cost: 0 min   Approved by A: Y   Approved by B: Y   -> Contract version bumped to 3.1
```

```
CCR-2: Q4 — Ciphertext SHA-256 input & encoding   Raised by: A/B   Time: H0.17
Problem: §6.3/§6.9 needed explicit byte layout and encoding for ciphertext_sha256.
Proposed change (exact routes/fields): WebCrypto AES-GCM output already contains ciphertext followed by the authentication tag; SHA-256 hashes raw `IV (12 bytes) || returned encrypted bytes` (tag included once, not appended separately); lowercase hex output.
Impact on A/B: Ensures identical ciphertext_sha256 across packages/crypto, API, and verifier.
Time cost: 0 min   Approved by A: Y   Approved by B: Y   -> Contract version bumped to 3.2
```

```
CCR-3: Q6 — Timelock XOR fallback & drand gating   Raised by: A/B   Time: H0.17
Problem: §6.10 timelock mode behavior when drand is disabled needed confirmation before S1.
Proposed change (exact routes/fields): XOR remains available; timelock operations throw `TimelockUnavailable` when disabled; real drand remains gated on Spike S1.
Impact on A/B: Preserves core release path and keeps T2-1 gated on S1.
Time cost: 0 min   Approved by A: Y   Approved by B: Y   -> Contract version bumped to 3.3
```

```
CCR-4: Q7a — Relay 1200-character limit   Raised by: A/B   Time: H0.17
Problem: §6.11 did not specify whether the 1200-char limit includes the `ST1.` prefix or where it is enforced.
Proposed change (exact routes/fields): 1200-character relay limit includes `ST1.` and is enforced by both encode and decode.
Impact on A/B: Prevents oversized QR/paste payloads on both sender and receiver.
Time cost: 0 min   Approved by A: Y   Approved by B: Y   -> Contract version bumped to 3.4
```

```
CCR-5: Q7b — Option ID validation   Raised by: A/B   Time: H0.17
Problem: §6/§8.2 needed strict option ID lookup and rejection rules for question permutations.
Proposed change (exact routes/fields): Option IDs are exactly `A`/`B`/`C`/`D`; lookup by ID and reject missing, duplicate, or invalid IDs.
Impact on A/B: Prevents silent mis-indexing during permutation and attribution.
Time cost: 0 min   Approved by A: Y   Approved by B: Y   -> Contract version bumped to 3.5
```

```
CCR-6: Q1 — §6.6 Ed25519 signature message formats (BLOCKED)   Raised by: A/B   Time: H0.17
Problem: Complete original §6.6 message formats are not yet verified in the local spec.
Proposed change (exact routes/fields): BLOCKED until complete original §6.6 message formats are found or all seven exact formats and field orders are jointly approved.
Impact on A/B: Blocks freezing §6.6 signature vectors and implementing signed endpoints.
Time cost: TBD   Approved by A: N   Approved by B: N   -> blocked
```

```
CCR-7: Q3 — §8.3 route #29 attribution scoring & boundaries (BLOCKED)   Raised by: A/B   Time: H0.17
Problem: Exact §8.3 route #29 scoring details are not yet verified/jointly approved.
Proposed change (exact routes/fields): BLOCKED until exact §8.3 route #29 is inspected and the scoring formula, input structure, matching rules, numerator/denominator, empty-input behavior, rounding, and verdict boundaries are jointly approved (preserving existing verdict thresholds).
Impact on A/B: Blocks implementing route #29 attribution and freezing attribution vectors.
Time cost: TBD   Approved by A: N   Approved by B: N   -> blocked
```

```
CCR-8: Route #3 — POST /enroll validation & profile fields   Raised by: A/B   Time: H1.0
Problem: §8.3 #3 needed explicit rules for lat/lng pairing and centre-specific fields on non-centre enrollments.
Proposed change (exact routes/fields): Centre accounts require a unique `centre_code`; `city` remains optional for centres; `lat` and `lng` must be provided together or omitted together and range-checked when supplied; reject `centre_code`, `city`, `lat`, or `lng` on non-centre enrollment requests; do not add centre-specific fields to non-centre profiles.
Impact on A/B: Aligns API validation and web enrollment form on Route #3 without changing frozen schemas/routes.
Time cost: 0 min   Approved by A: Y   Approved by B: Y   -> Contract version bumped to 3.6
```

```
CCR-9: Route #8 (GET /exams/:id) — ReleaseStatus & RosterEntry.state semantics   Raised by: A   Time: H1.0
Problem: §8.2/§8.3 did not specify `ReleaseStatus.seconds_remaining` when `beacon_open` is true, how `RosterEntry.state` is populated before seal and per role, or whether `fallback.needed` is total `k` vs remaining approvals.
Proposed change (exact routes/fields): (1) `ReleaseStatus.seconds_remaining`: return `0` whenever `beacon_open` is `true`, including `quorum_override`; otherwise `max(0, ceil((release_at - now) / 1000))`. (2) `RosterEntry.state`: role-scoped fields with defaults always present (`authority`: `{}`; `setter`: `{ submitted: boolean }`; `custodian`: `{ claimed: boolean, released: boolean }`; `centre`: `{ ciphertext_received: boolean, runs: number }`); centre `runs` counts `issued` print runs only. (3) `ReleaseStatus.fallback`: `fallback.needed` is total threshold `k`; `fallback.approvals` is the current approval count.
Impact on A/B: Aligns API Route #8 response with web Command Center without changing frozen schemas/routes.
Time cost: 0 min   Approved by A: Y   Approved by B: Y   -> Contract version bumped to 3.7
```

```
CCR-10: Route #31 (GET /public/exams/:id/commitment) — revealed semantics & Route #30 invariant   Raised by: A/B   Time: H1.0
Problem: §8.2/§8.3 did not explicitly state whether `Commitment.revealed` is derived from `exam.status === 'closed'` or `reveal_json !== null`.
Proposed change (exact routes/fields): `Commitment.revealed = (exam.status === 'closed')`, allowing Route #31 to read only public exam metadata without selecting `reveal_json`. Required invariant: Route #30 (`POST /exams/:id/close`) must successfully persist `reveal_json` before setting `status = 'closed'`.
Impact on A/B: Keeps Route #31 strictly public-metadata-only while guaranteeing consistency with Route #32/#33 after close.
Time cost: 0 min   Approved by A: Y   Approved by B: Y   -> Contract version bumped to 3.8
```

```
CCR-11: Route #32 (GET /public/exams/:id/reveal) — non-closed & invalid-reveal handling   Raised by: A/B   Time: H1.0
Problem: §8.1/§8.3 did not specify the error codes for Route #32 when an existing exam is not yet closed or has null/invalid `reveal_json`.
Proposed change (exact routes/fields): Public route; validate exam UUID before DB access; missing exam returns `404 NOT_FOUND`; existing exam with `status !== 'closed'` returns `409 CONFLICT`; closed exam with null or `paperSchema`-invalid `reveal_json` returns `500 INTERNAL` without exposing raw/invalid `reveal_json` in errors or logs; closed exam with valid `reveal_json` returns `200 OK` with validated `Paper` only (never private exam fields).
Impact on A/B: Aligns Route #32 error handling with Routes #13/#14 and CCR-10.
Time cost: 0 min   Approved by A: Y   Approved by B: Y   -> Contract version bumped to 3.9
```

```
CCR-12: Route #36 (POST /demo/exams/:id/set-release-in) — authority scope & seconds validation   Raised by: A/B   Time: H1.0
Problem: §8.1/§8.3 did not specify whether `authority` requires exam membership or whether negative `seconds` are permitted.
Proposed change (exact routes/fields): Authenticated, enrolled user with global `authority` role may call Route #36 for any existing exam (no exam-participant or assembler requirement). `seconds` must be an integer `>= 0` (negative/non-integer returns `422 VALIDATION`). `DEMO_MODE=false` returns `403 DEMO_DISABLED`. Status/mode limits preserved: allowed through `sealed` (beacon) and through `collecting` (drand), else `409 CONFLICT`.
Impact on A/B: Aligns `demoSetReleaseInRequestSchema` and Route #36 handler for demo countdown resets.
Time cost: 0 min   Approved by A: Y   Approved by B: Y   -> Contract version bumped to 3.10
```

```
CCR-13: Route #27 (GET /handoffs/:code) — public capability lookup, Base32 validation & current-schema behavior   Raised by: A/B   Time: H1.0
Problem: §8.1/§8.3 left ambiguity on auth vs public access, exact Base32 validation, and the exact 404 body vs the global error envelope; `0001_init.sql` `handoffs` has only `status in ('offered','accepted')` with no `expires_at` or `revoked_at` columns.
Proposed change (exact routes/fields): Public capability-based access (no auth, enrollment, or exam-membership check); rate-limited (`30/min/IP`) and `:code` redacted from request logs; `:code` must match `^[A-Z2-7]{8}$` (no lowercase normalization, else `422 VALIDATION`). Unknown well-formed codes return HTTP 404 with exact JSON `{ "valid": false, "message": "Handoff code not found." }` (bypassing the standard `{ ok: false, error }` envelope for that 404 response). `offered` and `accepted` handoffs return `200 { ok: true, data: Handoff }` with only `Handoff` fields. Future expiry/revocation requires a separate approved lifecycle decision and migration.
Impact on A/B: Aligns Route #27 with frozen `0001_init.sql` `handoffs` schema, rate limiting, and log redaction.
Time cost: 0 min   Approved by A: Y   Approved by B: Y   -> Contract version bumped to 3.11
```

```
CCR-14: Routes #34 & #35 (POST /demo/exams/:id/tamper & /restore) — request/response & conflict rules   Raised by: A/B   Time: H1.0
Problem: §8.1 route #34 was truncated after `'event_type' |` and §8.3 did not specify repeated tamper or empty-backup restore behavior.
Proposed change (exact routes/fields): Global `authority` role + `DEMO_MODE=true` (`403 DEMO_DISABLED` when false). Route #34 request: `{ seq: integer >= 1, field: 'note' | 'event_type', value: non-empty string }`, response `{ tampered: true, seq }`. Route #34 backs up the original `custody_entries` row to `custody_tamper_backups` before mutating without recomputing hashes; repeated tamper when `(exam_id, seq)` already has a backup returns `409 CONFLICT` (`"Custody entry already has a tamper backup"`), preserving the existing backup and leaving `custody_entries` unchanged. Route #35 restores saved original rows and deletes backups, returning `{ restored: true }`; if the exam has no backup rows, returns `409 CONFLICT` (`"No custody tamper backup exists for this exam"`) without modifying `custody_entries`.
Impact on A/B: Finalizes `demoTamperRequestSchema`, `demoTamperResponseSchema`, and Routes #34/#35 implementation.
Time cost: 0 min   Approved by A: Y   Approved by B: Y   -> Contract version bumped to 3.12
```

## Parking Lot
Not built; revisit after the expo (per `docs/MASTER_PROMPT.md` §15.3):
- Public leak-report page and cases inbox
- OSM tile map
- Collusion Lab with Tardos-style codes
- Passkey (WebAuthn) custodian approval
- KaTeX/diagram questions and a moderator role
- OpenTimestamps anchoring
- Zero-width-character text watermark
- AI incident copilot
- Stress Lab UI (numbers come from eval scripts)
- Feldman VSS, auditor role, Hindi/Kannada UI, OpenAPI docs, and CLI verifier
