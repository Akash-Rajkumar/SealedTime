# STATUS (updated: 2026-12-20 12:20 IST by Person A)
H used (A/B): 0.17/0 of 36   Time left (last stated, per person): A 35 h 50 min, B 36 h @ H0.17   Contract version: 3.0
Current phase: P0   Last gate passed: none   Tags: v1.0-core N
Cuts applied (from §4.5): none     Tier 2 decision: none

| Phase | State (todo/doing/done) | Owner | Branch | Merged? |
|---|---|---|---|---|
| P0 | doing | Person A | PersonA/skeleton | N |

Routes implemented (#): 1   Still 501: 2-44
Pages done: none               Pages shell-only: /, /auth, /app, /app/exams, /app/exams/:id, /app/exams/:id/mission, /app/exams/:id/seal, /app/exams/:id/attack-lab, /app/exams/:id/custody, /app/exams/:id/verify, /app/exams/:id/report, /app/setter/:examId, /app/custodian/:examId, /app/centre/:examId, /app/centre/:examId/offline, /app/centre/:examId/print/:run, /app/centre/:examId/viewer/:run, /verify/:examId, /c/:token, /security, /demo, /app/settings
Open CCRs: none                 Decisions: none
Paper artifacts captured: none Missing: none
Known issues: UNRESOLVED SPEC (§8.1 route #34 POST /demo/exams/:id/tamper request body truncated after `'event_type' |` in `docs/MASTER_PROMPT.md`)             Parking Lot: see below
Next 3 tasks: 1) Person B re-reviews pushed `PersonA/skeleton` (D1–D7 fixes) 2) Verify G0 gate criteria with Owner/Person B (Person A + B) 3) Raise CCR for §8.1 route #34 before implementing demo tamper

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
