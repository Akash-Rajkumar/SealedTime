# STATUS (updated: 2026-12-20 20:40 IST by Person A)
H used (A/B): 1/0 of 36   Time left (last stated, per person): A 35 h; B 20–28 h @ H0.17   Contract version: 3.5
Current phase: P1   Last gate passed: G0 (merge 59b2730879b4ca676bc8fadf9327774a8b350f9a)   Tags: v1.0-core N
Cuts applied (from §4.5): none     Tier 2 decision: none

| Phase | State (todo/doing/done) | Owner | Branch | Merged? |
|---|---|---|---|---|
| P0 | done | Person A | PersonA/skeleton -> main (`59b2730879b4ca676bc8fadf9327774a8b350f9a`) | Y |
| P1 | doing | Person A | PersonA/p1-foundations | N |

Routes implemented (#): 1, 2, 4   Still 501: 3, 5-44
Pages done: none               Pages shell-only: /, /auth, /app, /app/exams, /app/exams/:id, /app/exams/:id/mission, /app/exams/:id/seal, /app/exams/:id/attack-lab, /app/exams/:id/custody, /app/exams/:id/verify, /app/exams/:id/report, /app/setter/:examId, /app/custodian/:examId, /app/centre/:examId, /app/centre/:examId/offline, /app/centre/:examId/print/:run, /app/centre/:examId/viewer/:run, /verify/:examId, /c/:token, /security, /demo, /app/settings
Open CCRs: CCR-6 (Q1), CCR-7 (Q3)   Decisions: CCR-1 (Q2), CCR-2 (Q4), CCR-3 (Q6), CCR-4 (Q7a), CCR-5 (Q7b)
Paper artifacts captured: none Missing: none
Known issues: BLOCKED P1-A (`custody-append core`, Route #6 `POST /exams`, Route #9 `POST /exams/:id/open-collection`, and G1): CCR-6 (Q1 — §6.6 Custody event signature format truncated); UNRESOLVED SPEC (§8.1 route #34 POST /demo/exams/:id/tamper request body truncated after `'event_type' |` in `docs/MASTER_PROMPT.md`); BLOCKED: Q3 (§8.3 route #29 attribution scoring details)             Parking Lot: see below
Next 3 tasks: 1) Resolve CCR-6 (Q1) §6.6 signature formats and confirm Route #3/#5/#8 clarifications 2) Complete remaining P1-A routes (#3, #5, #6, #7, #8, #9) + custody-append core once CCR-6 is resolved 3) Run G1 gate (`routes 1-9 smoke; crypto tests pass`) with Person B

## CCRs (per §15.2)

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
