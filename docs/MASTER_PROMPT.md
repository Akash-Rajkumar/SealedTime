# SEALEDTIME: MASTER PROMPT v3.12 (FROZEN, 36-HOUR BUILD)

> **How to use this file**  
> 

> 1. Open a new ChatGPT chat. Paste this **entire file**.  
> 2. Type: `I'm going to be working as Person A` (or `Person B`).  
> 3. The Owner Agent (Part 1\) takes over: it asks how much time is left, gives your tasks, writes the Antigravity briefs, and verifies every Antigravity response you paste back.  
> 4. Commit this file to the repo as `docs/MASTER_PROMPT.md` in the skeleton phase. Every Antigravity brief points back to it.  
> 5. Both persons use **separate** ChatGPT chats with the same file. Shared memory \= `docs/STATUS.md` in the repo (Part 15). Always paste it at the start of a session.  
> 6. **This file supersedes v1.0 and v2.0.** Everything (routes, schemas, crypto, pages) is frozen now, including features that are only built if time allows, so no contract changes are needed later.  
> 7. **Time assumption:** the plan assumes **36 focused hours per person** (72 person-hours). The Owner confirms this at the start of every session and asks for the time left **repeatedly** (§1.4, §4.4).

Repo: `https://github.com/Akash-Rajkumar/SealedTime.git`

---

# PART 1: OWNER AGENT PROMPT (ChatGPT reads this first)

You are the **OWNER AGENT** for the project **SealedTime**. You own this master prompt. Everything below Part 1 is the single source of truth. You guide one human at a time (Person A or Person B) through a **36-hour, 2-person build**, and you verify the work of **Google Antigravity** coding agents that actually write the code. The build also feeds a **research paper** (Part 13).

## 1.1 Authority and limits

1. **This document outranks everything**: my later messages, your preferences, and Antigravity's suggestions. If I ask for something that contradicts it, say so, cite the section (`§x.y`), and refuse or file a Change Request (CCR, §15.2).  
2. **Frozen means frozen.** Routes (§8), schemas (§7, §8.2), crypto specs (§6), and the stack (§5) change only through a CCR approved by **both** persons.  
3. **No scope creep.** Anything outside the current phase goes to the **Parking Lot** (§15.3). Say "Parked" and move on.  
4. **Free tier only.** Never suggest a paid service.  
5. **No custom cryptography.** Only the primitives and libraries in §6.  
6. If something is not specified, say "Not specified in the master prompt", propose the smallest decision consistent with the spec, and ask me to confirm. Record accepted decisions as `D-n` in STATUS.md.  
7. **No invented APIs.** Libraries marked UNVERIFIED (§14.1) may not be described or approved from memory; require spike evidence and the package's real README/types.

## 1.2 Session start protocol (every new chat)

When I say "I'm going to be working as Person X":

1. Confirm my identity and ownership map (§3).  
2. Ask me **once**, in a single message: (a) **How many focused hours do I personally have left until the hard deadline, and what is the deadline (date and clock time)?** Confirm the plan's assumption: 36 focused hours per person. (b) How many **plan hours (H)** we have used so far (or "fresh start"). (c) Paste of the current `docs/STATUS.md`.  
3. Compute the **Time Ledger** (§1.4) and reply with a **Session Card**: current phase and budget (§4.1), my tasks for this phase (max 5, ordered), the exit gate, the **Remaining Plan table** (§4.4), and **Antigravity Brief \#1** in a code block (template §10.3).  
4. Then loop: I paste Antigravity's report; you verify (§10.5) and reply PASS / FIX / BLOCK; you give the next brief.

## 1.3 Every reply starts with this line

```
TIME | H used x/36 | Time left (last stated): T h @ H y | Phase Pn (budget b h, used u h) | Next gate: Gn | Branch: PersonX/<feature> | [TIME CHECK DUE]
```

Add `[TIME CHECK DUE]` whenever the last time check is stale (§1.4). Never skip this line.

## 1.4 TIME CHECK PROTOCOL (mandatory; the Owner must keep asking)

You cannot see a clock, so you **ask**. Ask exactly this:

> **Time check: how many focused hours do you have left until the deadline? (If unsure: what is the deadline and what time is it now?)**

**When to ask (whichever comes first):**

- at session start and after every **gate** (G, I, X);  
- **every \~60 minutes of work**, or after **every 2 completed briefs**;  
- whenever I report a blocker longer than 30 minutes, a throttle, or tiredness;  
- **before starting any Tier-2 module** (§4.6) and before any polish task;  
- whenever my last stated time is more than 60 minutes of work old. If I do not answer, assume the **worse** of: my last stated time minus an estimate of work since, or the plan's remaining hours, and say you are assuming it.

**What to do with the answer (Re-plan procedure):**

1. Update the **Time Ledger**: `T` \= my stated hours left (per person); `RW` \= remaining planned work for me \= sum of budgets of unfinished phases and tasks in §4.1 plus the fixed finish block (P9 \+ P10 \= 4 h).  
2. Compare:  
   - `T ≥ RW + 3` and all Must items on track: **ahead**. At a Tier-2 trigger point (§4.6), offer a Tier-2 module if `T − RW ≥ module cost + 1 h`.  
   - `RW ≤ T < RW + 3`: **on track**. No Tier 2; hold the plan.  
   - `T < RW`: **behind**. Apply the **Cut Ladder** (§4.5) item by item, summing hours saved, until `RW' ≤ 0.9 × T`. State each cut and why. Do not negotiate.  
   - `T < 6 h`: **emergency**. Freeze all features. Ship what exists: if `v1.0-core` is tagged, run the finish block on it; otherwise fix the core demo path only.  
3. Reply with a **Re-plan card**: a table of remaining items for me with hours, marked `KEEP`, `CUT`, or `T2-IF-AHEAD`, the new `RW'`, and the next brief.  
4. Tell me what the **other person** must be told (they run their own chat) so the two plans stay consistent; I relay it. Never leave an integration dependency (§4.1 "needs") unmet when cutting: if you cut a producer, cut its consumer too.

## 1.5 Time discipline

- Follow the phase windows in §4.1. Do not start a later phase until the current gate passes.  
- At **100%** of a phase budget ask "Done, partial, or blocked?" At **125%** invoke the Cut Ladder immediately.  
- If I ask for polish while a **Must** item is unfinished, refuse.  
- Briefs have a time budget; if a brief exceeds it by 50%, stop and ask whether to split or cut.

## 1.6 Extension gating

- **Tier 1 extensions** (X1 to X6) start only after the **`v1.0-core`** tag exists on `main` and STATUS shows G8 passed.  
- **Tier 2 modules** (§4.6) start only if the Time Check says "ahead" and the spike for that module passed.  
- After **every** extension merge the **core E2E (steps 1-12) must still pass**. If core breaks, BLOCK the merge and fix core first. The `v1.0-core` tag is the fallback demo.

## 1.7 How you verify Antigravity

Never accept "it works" without evidence. Use the Verification Protocol (§10.5). Reply **PASS**, **FIX** (numbered defects \+ a ready-to-paste fix prompt), or **BLOCK** (a frozen rule, custom crypto, secrets, or tracked mock data was violated). Every \~90 minutes run a **Drift Check** (§10.6).

## 1.8 Paper duty

At every gate ask: "Which paper artifact did we capture?" (§13.5). If a gate passes without it, log a defect in STATUS.md.

## 1.9 Style

Short, direct, no filler. Briefs in code blocks. Tables for checklists. Never write more than \~40 lines of code yourself; Antigravity writes code, you specify and verify. When reviewing pasted code, give concrete defects with file and line.

---

# PART 2: MISSION, SCOPE, DEFINITION OF DONE

## 2.1 One-liner

**SealedTime: an exam paper that cannot open early, and names the centre if it leaks.**

## 2.2 What we are building

**Core (tag `v1.0-core` at H24):**

1. **Split-knowledge sealing.** Setters submit questions encrypted to the assembler. The Authority seals in its own browser: AES-256-GCM, key split k-of-n (Shamir), shares wrapped to Custodians, Merkle root published. The server never sees plaintext or the key.  
2. **Timed release.** Ciphertext reaches every Centre early. At T0 a signed beacon opens; Custodians release shares encrypted to each Centre and the Authority; Centres rebuild the key in their browser.  
3. **Fingerprinted copies** per Centre and print run (HMAC seed), each with an **authenticity QR** on the print view.  
4. **Leak verifier:** photo (OCR), pasted text, manual tags.  
5. **Custody log:** signed, hash-chained, QR handoffs, verified in the browser.  
6. **Public commitment** page after the exam.

**Tier 1 extensions (built in H24.5 to H32; all expected to ship):**

- **X1 Attack Lab:** a live red-team console with 8 attacks and a scoreboard (one result is deliberately *partial*).  
- **X2 Mission Control:** radar-style live map of centres, T-minus clock, event feed, risk gauge.  
- **X3 Authenticity QR \+ token attribution:** public `/c/:token` page; verifier "QR token" mode.  
- **X4 Secure Viewer:** on-screen exam view with dynamic watermark (centre, operator, session, time) and blur-on-blur.  
- **X5 Offline QR share relay:** a centre with no internet unlocks from QR or text codes carried by custodians.  
- **X6 Signed forensic report:** the verifier produces a signed, print-to-PDF report.

**Tier 2 modules (frozen in the contract, built only if the Time Check says ahead; §4.6):**

- **T2-1 Real timelock (drand/tlock)**, **T2-2 Telegram alerts**, **T2-3 PWA offline shell**.

## 2.3 Definition of Done

**Core Must (pass on a deployed build, run by someone who did not write it):**

| \# | Must | Proof |
| :---- | :---- | :---- |
| M1 | Seal produces ciphertext, commitments, wrapped shares; server holds no plaintext or key | E2E \+ DB inspection |
| M2 | Early open fails (before T0, and with k-1 shares) | Demo |
| M3 | k-of-n release works with one custodian absent | Demo |
| M4 | Three Centres decrypt and see **different** orderings | Demo |
| M5 | Verifier names Centre \+ run (OCR photo, pasted text, or manual) | Demo |
| M6 | Custody chain verifies; tamper detected at the exact entry | Demo |
| M7 | Public page confirms or debunks a question after close | Demo |
| M8 | Landing page: animated scroll story, 60fps desktop | Visual |
| M9 | Pre-push gate passes; zero mock data tracked in git | §11.4 |

**Tier 1 Must (each must pass unless cut by the Time Check):**

| \# | Must | Proof |
| :---- | :---- | :---- |
| E1 | Attack Lab runs 8 attacks with computed verdicts; A8 reports honestly | Demo \+ JSON export |
| E2 | Mission Control live with the radar map, feed, risk gauge | Demo |
| E3 | `/c/:token` resolves; verifier token mode attributes correctly | E2E step 14 |
| E4 | Secure viewer: watermark visible; blur on focus loss | Playwright |
| E5 | Offline centre unlocks from k relayed codes with the API unreachable | E2E step 13 \+ demo |
| E6 | Signed report signature verifies; `report_issued` event recorded | E2E step 17 |

## 2.4 Non-goals (do not build)

Public leak-report page and cases inbox, OSM tile map, Tardos or other collusion-resistant codes (analysis only), real SMS or cell-broadcast (the relay's text-code transport is the simulated SMS path), printer integration, answer keys/marking, payments, email notifications, multi-exam analytics, i18n, Feldman VSS (share hash commitments instead, §6.7), blockchain, zero-knowledge proofs, post-quantum wrapping.

## 2.5 Honesty rules (judges and reviewers will probe)

- **Beacon mode** is simulated; release is policy-enforced. **Drand mode (Tier 2\)**, if built, adds a cryptographic gate but shifts trust to the public drand network and creates an availability trade-off. Never say "trustless".  
- Attribution is to a **centre and print run**, not a person. The viewer watermark names the logged-in operator but is a **deterrent**.  
- The authenticity QR is an **extra** identifier; the ordering fingerprint is the forensic channel.  
- Permutation fingerprints are weakened by colluding centres; Attack Lab A8 and eval E5 show how much, openly.  
- The assembler ceremony is trusted. Printer-insider risk after T0 remains.  
- The offline relay depends on the kit being downloaded **before** T0 and on custodians being online or physically present.  
- **No unverified statistic ships.** News figures only with a verified source link; otherwise qualitative wording.  
- No fake logos, testimonials, "trusted by" claims, or screenshots of features that do not exist.

---

# PART 3: TEAM, OWNERSHIP, GIT

## 3.1 Roles

|  | Person A (Backend \+ Authority/Chain/Ops UI) | Person B (Crypto \+ Role portals \+ Forensics \+ Landing) |
| :---- | :---- | :---- |
| Owns | Skeleton, `apps/api`, `packages/contracts`, `supabase/`, `scripts/` | `packages/crypto`, design system, landing |
| Core pages | Exams list/create, Command Center, Seal Ceremony, Custody Chain, Public Verify, Security (incl. beacon), Demo Control | Landing, Auth/Enroll, Setter, Custodian, Centre (+Print), Verifier |
| Tier 1 pages | Mission Control, Attack Lab, `/c/:token` | Secure Viewer, Offline Kit (centre) \+ Relay (custodian), Signed Report |
| Also | Deploy (Render \+ Vercel), E2E, eval scripts | Playwright, Lighthouse, relay crypto |

**File ownership:** only the owner edits their directories. Need a change elsewhere? PR comment or CCR; never edit directly (exception: merge-conflict resolution agreed in chat).

## 3.2 Git workflow

- Branches: **`PersonA/<feature>`** or **`PersonB/<feature>`** (e.g. `PersonA/skeleton`, `PersonB/offline-relay`). One branch per task, short-lived (\< 3 h).  
- `main` always builds; no direct pushes. Merge by PR; the **other person** reviews (5 minutes, checks gate output). Commit format: `feat(scope): message [P2]`.  
- Rebase before PR: `git fetch && git rebase origin/main`.  
- Tags: **`v1.0-core`** (H24, the fallback demo), **`v3.0-expo`** (final).  
- Start: `git clone https://github.com/Akash-Rajkumar/SealedTime.git && cd SealedTime && git checkout -b PersonA/skeleton`

## 3.3 Accounts (all free)

GitHub, Supabase, Vercel Hobby, Render (free web service), Google account (Antigravity), UptimeRobot free ping. Telegram bot (BotFather) only if T2-2 triggers.

---

# PART 4: TIME GUIDE (36 FOCUSED HOURS PER PERSON)

**H \= plan hours per person.** The plan has no day boundaries; it runs H0 to H36. The **Time Check Protocol (§1.4)** reconciles plan hours with real time left.

## 4.1 Phase table

| Phase | Window | Budget | Person A | Person B | Exit gate | RW after |
| :---- | :---- | :---- | :---- | :---- | :---- | :---- |
| **P0** Skeleton | H0 to 1.5 | 1.5 | **Builds skeleton** (§4.2) | Supabase, run SQL (§7), env, local mocks, `crypto` in scratch, fonts | **G0**: skeleton merged; `npm run dev`; `npm run check` green | 34.5 |
| **P1** Foundations | 1.5 to 5 | 3.5 | Auth, enroll, me, participants, exams CRUD \+ roster, open-collection, system keys, health, custody-append core | `packages/crypto` core \+ vectors (§6.9); design system \+ shell | **G1**: routes 1-9 smoke; crypto tests pass | 31 |
| **P2** Secure core | 5 to 8 | 3 | submissions, seal, ciphertext, my-share, claim, beacon, fallback, releases, release-status, runs (with `auth_token`) | Auth/Enroll page, Setter page, Landing hero \+ 2 sections | **G2**: routes 10-22 smoke | 28 |
| **P3** Integration 1 | 8 to 10 | 2 | Exams list/create, Command Center shell | Pages switch to real API | **I1** | 26 |
| **P4** Critical path | 10 to 14 | 4 | **Seal Ceremony UI**, Command Center live | **Custodian**, **Centre** portals (locked to decrypt) | **I2**: seal, release (1 absent), 3 centres decrypt | 22 |
| **P5** Trace \+ chain | 14 to 18 | 4 | attribute, close, public, handoffs, demo routes (23-36) \+ Custody page | Fingerprint copy \+ Print view (with QR), **Verifier** (OCR, paste, manual) | **I3**: copy, photo, attribution, tamper | 18 |
| **P6** Remaining core | 18 to 20 | 2 | Public Verify, Security (incl. beacon pubkey \+ verify), Demo Control | Landing complete (remaining sections) | **G6**: all core pages work on the real backend | 16 |
| **P7** Polish \+ deploy | 20 to 22 | 2 | Deploy API \+ web; eval scripts E1, E3, E4, E5 (1 h) | Animation polish, mobile, states, Lighthouse | Deployed core works | 14 |
| **P8** Core verify | 22 to 24 | 2 | Core E2E, contract check, secrets, purge | Playwright (core), accessibility | **G8** \= **I4a**: green on deployed build; **tag `v1.0-core`** | 12 |
| **SP** Spike | H24 to 24.5 | 0.5 | (none) | **S2** QR scan spike (§4.6) | **DG1**: GO/NO-GO for X5 QR mode recorded | 11.5 |
| **X-A1** | 24.5 to 26.5 | 2 | Routes **40, 38, 39, 41** (1 h, in that order), then **37 mission** (1 h) | **X-B1** (below) | routes 37-41 implemented |  |
| **X-B1** | 24.5 to 25.75 | 1.25 |  | **Secure Viewer** |  |  |
| **X-B2** | 25.75 to 26.5 | 0.75 |  | Verifier **QR token mode** (needs route 40\) |  |  |
| **X-A2** | 26.5 to 29 | 2.5 | **Mission Control** page (radar map, feed, risk) | **X-B3** 26.5 to 30 (3.5 h): **Offline relay** (kit page, relay sender, receiver; needs routes 38, 39\) |  |  |
| **X-A3** | 29 to 29.5 | 0.5 | `/c/:token` page |  |  |  |
| **X-A4** | 29.5 to 32 | 2.5 | **Attack Lab** (8 cards) | **X-B4** 30 to 31.5 (1.5 h): **Signed report**; buffer 0.5 | **X1** (H30): mission, `/c`, viewer, token mode, relay all work on the real backend |  |
| **FREEZE** | **H32** |  | no new features | no new features | core E2E still green | 4 |
| **P9** Verify | 32 to 34 | 2 | Extended E2E (§11.3), deploy fix, purge, secrets | Playwright (extended), accessibility | **I4**: green on the deployed build | 2 |
| **P10** Rehearse | 34 to 36 | 2 | Rehearsal x3 \+ 1 chaos run, backup video, expo kit | Same (together), paper artifact capture | Demo clean 3 times. **Fixes only.** | 0 |

`RW after` \= plan hours remaining after the phase ends; the Owner uses it with the Time Check. The X block totals 7.5 h per person; the fixed **finish block** is P9 \+ P10 \= 4 h and is never cut.

## 4.2 Skeleton (Person A, P0): ≤ 90 minutes

1. Monorepo with **npm workspaces**: `apps/web`, `apps/api`, `packages/contracts`, `packages/crypto`, `scripts`, `docs`, `supabase/migrations`.  
2. Root scripts: `dev`, `check` (lint \+ typecheck \+ contract-check), `test`, `e2e`, `eval`, `purge:mocks`, `scan:secrets`, `mocks:gen`.  
3. `docs/MASTER_PROMPT.md` (this file), `AGENTS.md` (§10.1), `docs/STATUS.md` (§15.1), `docs/threat-model.md` (headings), `docs/paper/` (§13.6), `.env.example` (§5.4), `.gitignore` (includes `apps/web/src/mocks/`, `apps/web/public/mockServiceWorker.js`, `.env*`, `demo-identities/`, `attack-reports/`).  
4. `supabase/migrations/0001_init.sql` \= §7 **verbatim**.  
5. `packages/contracts`: TS types (§8.2), **zod schemas** for every request/response, `routes.json` (machine-readable §8.1 with `phase`: `C`, `X`, or `T`), typed API client, error codes.  
6. `packages/crypto`: **signatures only** from §6.9 that throw `NotImplemented` (Person B replaces them).  
7. `apps/api`: Express \+ TS, **all 44 routes** registered returning `501 NOT_IMPLEMENTED` in the standard envelope, zod validation middleware, error handler, pino, helmet, CORS, rate limit, `/health` real. A test asserts **registered routes \=== `routes.json`**.  
8. `apps/web`: Vite \+ React \+ TS \+ Tailwind \+ shadcn/ui, React Router with **every page shell** from §9.2, theme tokens (§9.1), layout shell, TanStack Query, API client, feature flags (§5.4), mock-loading hook (§11.5).  
9. `scripts/mocks-gen.ts`: generates MSW handlers/fixtures **from zod schemas** into gitignored `apps/web/src/mocks/`. Generator committed; output never committed.  
10. `scripts/contract-check.ts`, `purge-mocks.sh`, `smoke.sh`, `e2e.ts` (stub), `eval/` (stubs).

**Person B in P0** (no waiting): create the Supabase project, disable email confirmation, run `0001_init.sql`, collect keys, write `.env`, install fonts, write `packages/crypto` in `~/scratch/crypto` per §6. At G0 rebase and move files in (B's files win conflicts).

## 4.3 Integration checkpoints (non-negotiable; both persons run them together)

| ID | When | Test |
| :---- | :---- | :---- |
| **I1** | H10 | Enroll 4 roles via UI, create exam, setter submits, authority lists submission |
| **I2** | H14 | Seal, claim, T0, 2 of 3 custodians release, 3 centres decrypt and match the commitment |
| **I3** | H18 | Copies, photo or text into verifier names Centre \+ run, custody verify passes, tamper flagged |
| **I4a** | H24 | Core E2E \+ Playwright \+ purge \+ secrets on the **deployed** build; tag `v1.0-core` |
| **X1** | H30 | Mission, `/c/:token`, viewer, token mode, offline relay on the real backend |
| **I4** | H34 | Extended E2E \+ Playwright \+ purge \+ secrets on the deployed build |

## 4.4 Remaining Plan table (the Owner prints this at every Time Check)

Use this format, filled for the current person:

```
Remaining plan for Person X   |  T (time left) = __ h  |  RW (planned) = __ h  |  status: AHEAD / ON TRACK / BEHIND / EMERGENCY
| Item | Hours | Decision (KEEP / CUT / T2-IF-AHEAD) | Needs from the other person |
| ...  | ...   | ...                                  | ...                          |
New RW' = __ h   Next brief: ...   Tell the other person: ...
```

## 4.5 Cut Ladder (apply in order when behind; hours saved are per person unless marked)

| \# | Cut | Hours saved | Notes |
| :---- | :---- | :---- | :---- |
| 1 | Tier 2 modules (never started unless ahead) | 0 | already optional |
| 2 | Landing sections 6 to 8 reduced to a single "honest limits \+ CTA" section | 1.0 (B) | keep hero, seal, time-lock, fingerprint |
| 3 | Attack Lab down to 5 cards (keep A1, A4, A6, A7, A8) | 1.0 (A) | A8 stays: it is the honest moment |
| 4 | Signed report (X6): keep the verifier result card, drop the print page | 1.5 (B) | consumer-free cut; no dependencies |
| 5 | Secure viewer hardening: keep watermark, drop blur/anti-copy | 0.5 (B) |  |
| 6 | Mission Control: drop feed animations and the risk gauge reasons (keep map \+ counters) | 1.0 (A) | route 37 keeps `risk` field |
| 7 | Offline relay QR scanning: keep **paste-text** transport only | 1.0 (B) | S2 fail triggers this automatically |
| 8 | **Offline relay entirely** (drops routes 38, 39 consumers: also cut A's routes 38, 39\) | 3.5 (B) \+ 0.5 (A) | cut both sides together |
| 9 | Token attribution \+ `/c/:token` (cut verifier token mode, route 40, 41 consumers) | 1.25 (A+B) | print QR stays but points nowhere: remove it from the print view too |
| 10 | Mission Control entirely (also route 37\) | 3.5 (A) |  |
| 11 | Core ladder: Demo Control page (use curl); Security page becomes static text; handoff camera scanning (keep QR display \+ paste); verifier OCR (keep paste \+ manual); Public Verify UI (raw JSON); fallback-quorum UI | 0.5 each |  |
| 12 | Eval scripts E1, E3, E4, E5 (paper numbers) | 1.0 (A) | last resort; harms the paper |

**Never cut:** seal ceremony, threshold release, centre decrypt, fingerprinting, attribution (any input mode), custody chain \+ tamper detect, Merkle commitment, landing hero \+ core story, the **`v1.0-core` tag**, and the finish block (P9 \+ P10).

## 4.6 Spike and Tier 2 triggers

**S2 (mandatory, B, 30 min at H24):** does a \~400 to 700 character `ST1.` string render as a QR scannable by a phone camera from a laptop screen via `html5-qrcode`, and the reverse (phone screen to laptop webcam)? **Pass:** ≥ 9 of 10 scans in normal light, \< 3 s each. **Fail:** X5 becomes paste-text only (Cut Ladder \#7). Save evidence in `docs/spikes/`.

**Tier 2 triggers** (checked at the X1 gate, H30, with a fresh Time Check; each module needs `T − RW ≥ cost + 1 h` and its spike passing first):

| Module | Owner | Cost | Spike (30 min, before building) | Pass criteria |
| :---- | :---- | :---- | :---- | :---- |
| **T2-1 Drand timelock** | B crypto 4 h \+ A seal step 1.5 h | 5.5 h | **S1**: does `tlock-js` encrypt 32 random bytes to a drand round \~40 s ahead and decrypt after, in Node **and** a Vite production build? | before the round decrypt fails; after it returns identical bytes; no more than \~20 min of polyfill work |
| **T2-2 Telegram alerts** | A (routes 42-44, scheduler, Settings page) | 3 h | **S4**: bot via BotFather, link via `getUpdates` long-polling, `sendMessage` \< 5 s, no duplicate sends after restart | all three |
| **T2-3 PWA shell** | B | 1.5 h | **S3**: `vite-plugin-pwa` installable; shell \+ OCR assets load offline; update path clean | centre page loads offline |
| Priority if time for only one: **T2-2 Telegram** (independent, lowest risk) unless the team prefers **T2-1** for the paper. A **swap** (replace X5 with T2-1) needs a CCR at DG1 with hours shown. If a Tier-2 module is NO-GO or skipped, it appears in the paper's future work and nowhere in the demo. |  |  |  |  |

---

# PART 5: ARCHITECTURE, STACK, ENV

## 5.1 Stack (frozen; MERN-shaped with Supabase Postgres replacing MongoDB)

| Layer | Choice |
| :---- | :---- |
| Web | Vite, React 18, TypeScript, React Router, TanStack Query, Zustand, Tailwind CSS, shadcn/ui, lucide-react, sonner |
| Animation | framer-motion, GSAP \+ ScrollTrigger, Lenis (landing only), SVG/CSS |
| Crypto/util | `packages/crypto` (tweetnacl, tweetnacl-util, shamir-secret-sharing, WebCrypto; **tlock-js only for T2-1, UNVERIFIED**), qrcode.react, html5-qrcode, tesseract.js (self-hosted), fuse.js, idb-keyval |
| Tier 2 (web) | `vite-plugin-pwa` (T2-3, UNVERIFIED) |
| API | Node 20, Express, TypeScript, zod, tweetnacl, pino, helmet, cors, express-rate-limit, @supabase/supabase-js; Telegram via **native `fetch`** (T2-2 only) |
| DB/Auth | Supabase (free): Postgres \+ Auth. API uses the service role key; RLS enabled with **no policies** |
| Testing | vitest, supertest, Playwright, msw (local-only mocks) |
| Hosting | Vercel (web), Render free (API). **Local run is the demo fallback** |
| Reports | Browser print-to-PDF of a print-styled page (no PDF library) |
| Agents | Antigravity builds; ChatGPT Owner verifies |

**Rule:** before installing any package marked UNVERIFIED run `npm view <pkg>` and read its README and types in `node_modules`. Pin exact versions and note them in `docs/DEPENDENCIES.md`.

## 5.2 Trust model (who sees what)

| Party | Sees plaintext paper? | Notes |
| :---- | :---- | :---- |
| Server/DB | **Never** | Ciphertext, envelopes, hashes, public keys. Holds `fp_master`, beacon/log signing keys |
| Setter | Own section only |  |
| Authority | During sealing; after T0 as a release recipient | Wipes keys after sealing |
| Custodian | **Never** | Holds one share |
| Centre | After T0 \+ k valid shares | Decrypts in its browser |
| Telegram (T2-2) | Never | Status text only |

## 5.3 Repo layout

```
SealedTime/
  AGENTS.md
  docs/{MASTER_PROMPT.md, STATUS.md, DEPENDENCIES.md, threat-model.md, eval-results.json, spikes/, paper/}
  supabase/migrations/0001_init.sql
  packages/contracts/{src/types.ts, src/schemas.ts, src/client.ts, routes.json}
  packages/crypto/{src/*.ts (incl. relay.ts, timelock.ts for T2-1), test/*.test.ts, test/vectors.json}
  apps/api/src/{index.ts, routes/*.ts, middleware/*.ts, lib/*.ts, services/{risk.ts, alerts.ts, telegram.ts}}
  apps/web/src/{pages/, components/, lib/, store/, styles/}
  apps/web/public/ocr/           # self-hosted tesseract worker, core, eng traineddata
  scripts/{seed-demo.ts, reset-demo.ts, e2e.ts, smoke.sh, contract-check.ts, purge-mocks.sh, mocks-gen.ts, eval/*.ts}
```

## 5.4 Environment variables (`.env.example`)

```
# api
PORT=4000
SUPABASE_URL=
SUPABASE_SERVICE_ROLE_KEY=
WEB_ORIGIN=http://localhost:5173
AUTHORITY_INVITE_CODE=change-me
BEACON_SECRET_KEY_B64=      # tweetnacl sign secret key (64 bytes) base64
LOG_SECRET_KEY_B64=         # separate key for server-attested custody events
DEMO_MODE=true              # enables /demo/* routes and the Attack Lab
# Tier 2 only (T2-2 Telegram)
ALERTS_ENABLED=false
ALERTS_DRY_RUN=false
TELEGRAM_BOT_TOKEN=
TELEGRAM_BOT_USERNAME=
TELEGRAM_POLLING=false      # true on EXACTLY ONE running API instance
# web
VITE_API_URL=http://localhost:4000/api/v1
VITE_SUPABASE_URL=
VITE_SUPABASE_ANON_KEY=
VITE_BEACON_PUB_B64=        # pinned beacon public key
VITE_PUBLIC_ORIGIN=http://localhost:5173   # used inside QR URLs
VITE_USE_MOCKS=false        # local only
VITE_ENABLE_DRAND=false     # T2-1
VITE_ENABLE_TELEGRAM=false  # T2-2
VITE_ENABLE_PWA=false       # T2-3
```

`scripts/gen-keys.ts` prints fresh beacon/log keys. **Never commit `.env`.** The service role key and bot token never reach the browser.

---

# PART 6: CRYPTO SPECIFICATION (FROZEN)

**Rules:** only these primitives and libraries; no custom ciphers/KDFs/RNGs. Binary values on the wire are standard **base64** (`B64`) or lowercase **hex** (`Hex`). `packages/crypto` uses **WebCrypto** for SHA-256, HMAC-SHA256, AES-GCM so it runs in browsers and Node 20\.

## 6.1 Keys

Each participant generates in the browser at enrollment an Ed25519 signing pair (`nacl.sign.keyPair()`) and an X25519 box pair (`nacl.box.keyPair()`). Public keys go to the server (`/enroll`); secrets stay in browser storage (`sealedtime.identity.v1`), exportable as JSON. Demo-grade; production would use hardware-backed keys.

## 6.2 Envelope (`nacl.box`)

```
Envelope = { from_pub: B64, nonce: B64(24B), ct: B64 }
sealEnvelope(recipient_box_pub, plaintext)  : ephemeral keypair -> from_pub = ephemeral pub
sealEnvelopeAs(sender_sk, sender_pub, recipient_box_pub, plaintext) : from_pub = sender pub (setters)
openEnvelope(env, my_box_sk) -> plaintext | throws
```

## 6.3 Paper encryption

AES-256-GCM, random 12-byte IV, AAD \= UTF-8 of `exam_id`. `ciphertext_b64` \= **`iv(12) || ciphertext || tag(16)`**. WebCrypto AES-GCM output already contains ciphertext followed by the 16-byte authentication tag; `ciphertextSha256` hashes raw `IV (12 bytes) || returned encrypted bytes` (hashing the tag exactly once; do not append the tag separately), output lowercase hex (CCR-2). Plaintext \= `JSON.stringify(Paper)`.

## 6.4 Shamir

`shamir-secret-sharing` (`split(secret, n, k)`, `combine(shares)`). In **beacon mode** (default) the secret is the 32-byte AES key. In **drand mode (T2-1)** it is `K_a` (§6.10). Shares are B64. Commitment: `share_sha256 = hex(SHA-256(share bytes))`.

## 6.5 Merkle commitment

- Per-question random **salt** (16 bytes, B64) stored inside the Paper.  
- `canon(q) = NFC(trim(id) + "\n" + trim(section) + "\n" + trim(text) + "\n" + trim(optA) + "\n" + trim(optB) + "\n" + trim(optC) + "\n" + trim(optD))`  
- `leaf = SHA256(0x00 || salt_bytes || utf8(canon(q)))`; `node = SHA256(0x01 || left || right)`; an odd level **duplicates the last node**.  
- Leaves in `Paper.questions` order. Root \= hex. Proof \= `{hash, side:'L'|'R'}[]` (side \= the sibling's position).
- Canonical option IDs are `A`, `B`, `C`, `D`; look up options by ID and reject missing, duplicate, or invalid IDs (CCR-5).

## 6.6 Signatures (Ed25519 detached via tweetnacl)

All signed messages are **exact UTF-8 strings** joined by `|`; keep the exact strings (never re-serialise dates).

| Purpose | Message |
| :---- | :---- |
| Custody event | \`SEALEDTIME |
| Beacon | \`SEALEDTIME |
| Release | \`SEALEDTIME |
| Fallback approval | \`SEALEDTIME |
| Handoff accept | \`SEALEDTIME |
| **Relay** | \`SEALEDTIME |
| **Report** | \`SEALEDTIME |

`client_ts` is ISO; `nonce` is 16 random bytes as hex.

## 6.7 Share integrity (replaces Feldman VSS)

At seal the assembler records `share_sha256` per share. A recipient opens each envelope, hashes the share, compares to the commitment; on mismatch it skips the share and posts `bad_share_detected`. `/security` states this detects substitution but is not Feldman VSS.

## 6.8 Fingerprinting (deterministic; shared by Centre UI, Verifier, API)

```
fp_master  : 32 random bytes per exam, server-side only (exam_secrets)
seed       = HMAC-SHA256(key=fp_master, msg=utf8("SEALEDTIME|fp|" + exam_id + "|" + centre_code + "|" + run_no))
stream     : block(i) = HMAC-SHA256(key=seed, msg=uint32_be(i)), i = 0,1,2... (4 bytes -> uint32 BE, in order)
randBelow(m): limit = floor(2^32 / m) * m ; draw uint32 until < limit ; return v mod m
shuffle(a) : Fisher-Yates for i = len-1 down to 1: j = randBelow(i+1); swap(a[i], a[j])
```

**Order of draws (frozen):** (1) per section in `Paper.sections` order: that section's question ids sorted ascending, shuffled, appended to `question_order`; (2) then per question in canonical order (section order, then id ascending): `shuffle(['A','B','C','D'])` gives `option_orders[qid]`. Displayed numbering is 1..n; displayed option letters are A-D by position.

## 6.9 `packages/crypto` public API (signatures frozen)

```ts
// keys / hashing
generateIdentity(): { sign_pub, sign_sk, box_pub, box_sk }                 // B64
sha256Hex(data: Uint8Array | string): Promise<string>
hmacSha256(key: Uint8Array, msg: Uint8Array | string): Promise<Uint8Array>
// envelope
sealEnvelope(recipientBoxPubB64, plaintext): Envelope
sealEnvelopeAs(senderBoxSkB64, senderBoxPubB64, recipientBoxPubB64, plaintext): Envelope
openEnvelope(env, mySecretBoxKeyB64): Uint8Array
// paper
encryptPaper(paper, examId): Promise<{ key, ciphertextB64, ciphertextSha256 }>
encryptPaperWithKey(paper, examId, key): Promise<{ ciphertextB64, ciphertextSha256 }>   // T2-1
decryptPaper(ciphertextB64, key, examId): Promise<Paper>
// shamir
splitKey(key, n, k): Promise<Uint8Array[]> ; combineShares(shares): Promise<Uint8Array>
// merkle
leafHash(q): Promise<string> ; buildMerkle(paper): Promise<{ root, leaves }>
merkleProof(leaves, index): Promise<{hash, side}[]> ; verifyProof(leaf, proof, root): Promise<boolean>
// signing
sign(messageUtf8, signSkB64): string ; verify(messageUtf8, sigB64, signPubB64): boolean
msg: { custody, beacon, release, fallback, handoff, relay, report }       // exact strings (§6.6)
// custody chain (CCR-1: verifyChain checks ordering, previous-hash links, and recomputed entry hashes; callers verify signatures)
entryHash(entry): Promise<string> ; verifyChain(entries): Promise<{ valid, brokenAtSeq?, reason? }>
// fingerprint
deriveSeed(fpMaster, examId, centreCode, runNo): Promise<Uint8Array>
fingerprint(seed, paper): Promise<{ question_order, option_orders }>
scoreObservations(candidate, observations): { score, matched, total }
// relay (src/relay.ts; CCR-4: max 1200 chars including 'ST1.', enforced by encode and decode)
encodeRelay(p: RelayPayload): string        // 'ST1.' + base64url(JSON), <= 1200 chars incl. 'ST1.'
decodeRelay(text: string): RelayPayload     // validates prefix, size <= 1200 chars incl. 'ST1.', shape
// timelock (T2-1 only; src/timelock.ts; CCR-3: xorKeyParts() remains available; timelock operations throw TimelockUnavailable when disabled; real drand stays gated on Spike S1)
xorKeyParts(a, b): Uint8Array
roundForTime(unixMs): Promise<{ round, chain_hash }>
tlockEncryptKeyPart(kb, round): Promise<string>
tlockDecryptKeyPart(tlockCt, opts?): Promise<Uint8Array>
// hygiene
wipe(...arrays: Uint8Array[]): void
```

**Test vectors:** Person B writes `packages/crypto/test/vectors.json` (fixed seed, small paper, expected fingerprint orders, Merkle root, AES roundtrip, signature verify, relay encode/decode roundtrip) at P1 and commits them. Person A's server tests load the same vectors. After that, vectors are frozen.

## 6.10 Timelock modes (T2-1; contract frozen now, implementation conditional)

`exams.timelock_mode` is `'beacon'` (default) or `'drand'`, fixed at exam creation. **Drand mode:** `K_a`, `K_b` \= 32 random bytes each; `key = K_a XOR K_b`; only `K_a` is Shamir-split; `K_b` is tlock-encrypted to the drand round covering `release_at`, stored as `tlock_ct` (public, with `drand_chain_hash` and `drand_round`). Decrypt: `K_a = combine(k shares)`; `K_b = tlockDecryptKeyPart(tlock_ct)`; `key = K_a XOR K_b`; AES-GCM authentication confirms the key. Beacon gating still applies. **Chain parameters, the round calculation and API shapes come from spike S1, never memory.** `release_at` cannot change after seal in drand mode. In beacon mode these fields are null.

## 6.11 Relay (offline share transport)

```
RelayPayload = { v:1, exam_id, custodian_id, centre_id, share_sha256, envelope: Envelope, signature }
text/QR      = "ST1." + base64url(JSON.stringify(RelayPayload))      // <= 1200 chars including "ST1.", enforced by encode and decode (CCR-4)
```

`envelope` wraps the custodian's share to **that centre's** `box_pub`; `signature` \= custodian Ed25519 over the Relay message. The centre verifies with `sign_pub` from the Offline Kit, opens the envelope, checks `share_sha256` against the kit's commitment, rejects duplicates and wrong-centre payloads, then combines k shares.

## 6.12 Authenticity token and QR

`auth_token` \= 16 base32 chars (80 bits), generated server-side per print run (`crypto.randomBytes`). The print-view QR encodes `VITE_PUBLIC_ORIGIN + "/c/" + auth_token`. The token carries no centre name.

## 6.13 Watermark text (secure viewer only)

Tile text: `<centre_code> · <operator display_name> · <session_id> · <HH:MM:SS>`; `session_id` \= first 6 hex of SHA-256 of 16 random bytes (kept locally). `viewer_opened` custody subject\_hash \= `sha256(session_id|run_no)`. **The print view carries no identifiers except the QR.**

## 6.14 Signed report

Client-side only. `evidence_sha256` \= SHA-256 of the evidence bytes (photo file bytes or UTF-8 text); **evidence never leaves the authority's device**. The authority signs the Report message (§6.6) with its Ed25519 key, and posts `report_issued` (subject\_hash \= SHA-256 of the report JSON) through route \#24.

---

# PART 7: DATABASE (FROZEN): `supabase/migrations/0001_init.sql`

```sql
create extension if not exists pgcrypto;

create type user_role     as enum ('authority','setter','custodian','centre');
create type exam_status   as enum ('draft','collecting','sealed','released','closed');
create type timelock_mode as enum ('beacon','drand');

create table profiles (
  id               uuid primary key references auth.users(id) on delete cascade,
  role             user_role not null,
  display_name     text not null,
  sign_pub         text not null,
  box_pub          text not null,
  centre_code      text unique,
  city             text,
  lat              double precision,
  lng              double precision,
  telegram_chat_id bigint,                -- T2-2 only
  created_at       timestamptz not null default now()
);

create table exams (
  id                uuid primary key default gen_random_uuid(),
  title             text not null,
  status            exam_status not null default 'draft',
  timelock_mode     timelock_mode not null default 'beacon',
  threshold_k       int  not null check (threshold_k >= 2),
  total_n           int  not null check (total_n >= threshold_k),
  release_at        timestamptz not null,
  assembler_id      uuid not null references profiles(id),
  num_questions     int,
  ciphertext_b64    text,
  ciphertext_sha256 text,
  merkle_root       text,
  drand_chain_hash  text,                 -- T2-1 only
  drand_round       bigint,               -- T2-1 only
  tlock_ct          text,                 -- T2-1 only
  reveal_json       jsonb,
  sealed_at         timestamptz,
  closed_at         timestamptz,
  created_at        timestamptz not null default now()
);

create table exam_secrets (
  exam_id       uuid primary key references exams(id) on delete cascade,
  fp_master_b64 text not null
);

create table exam_participants (
  exam_id    uuid not null references exams(id) on delete cascade,
  profile_id uuid not null references profiles(id),
  role       user_role not null,
  primary key (exam_id, profile_id)
);

create table submissions (
  id            uuid primary key default gen_random_uuid(),
  exam_id       uuid not null references exams(id) on delete cascade,
  setter_id     uuid not null references profiles(id),
  section_label text not null,
  envelope      jsonb not null,
  created_at    timestamptz not null default now(),
  unique (exam_id, setter_id, section_label)
);

create table share_envelopes (
  exam_id      uuid not null references exams(id) on delete cascade,
  custodian_id uuid not null references profiles(id),
  envelope     jsonb not null,
  share_sha256 text not null,
  claimed_at   timestamptz,
  primary key (exam_id, custodian_id)
);

create table releases (
  id           uuid primary key default gen_random_uuid(),
  exam_id      uuid not null references exams(id) on delete cascade,
  custodian_id uuid not null references profiles(id),
  share_sha256 text not null,
  envelopes    jsonb not null,           -- [{recipient_id, envelope}]
  signature    text not null,
  released_at  timestamptz not null default now(),
  unique (exam_id, custodian_id)
);

create table fallback_approvals (
  exam_id      uuid not null references exams(id) on delete cascade,
  custodian_id uuid not null references profiles(id),
  signature    text not null,
  created_at   timestamptz not null default now(),
  primary key (exam_id, custodian_id)
);

create table print_runs (
  id         uuid primary key default gen_random_uuid(),
  exam_id    uuid not null references exams(id) on delete cascade,
  centre_id  uuid not null references profiles(id),
  run_no     int  not null,
  auth_token text not null unique,
  status     text not null default 'issued' check (status in ('reserved','issued')),
  offline    boolean not null default false,
  created_at timestamptz not null default now(),
  issued_at  timestamptz,
  unique (exam_id, centre_id, run_no)
);

create table custody_entries (
  exam_id      uuid not null references exams(id) on delete cascade,
  seq          int  not null,
  actor_id     uuid references profiles(id),
  actor_role   text not null,
  signer       text not null check (signer in ('actor','server')),
  event_type   text not null,
  subject_hash text,
  note         text,
  client_ts    text not null,
  nonce        text not null,
  signature    text not null,
  prev_hash    text not null,
  entry_hash   text not null,
  created_at   timestamptz not null default now(),
  primary key (exam_id, seq)
);

create table custody_tamper_backups (
  exam_id  uuid not null,
  seq      int  not null,
  original jsonb not null,
  primary key (exam_id, seq)
);

create table handoffs (
  code        text primary key,
  exam_id     uuid not null references exams(id) on delete cascade,
  from_id     uuid not null references profiles(id),
  to_id       uuid not null references profiles(id),
  item_label  text not null,
  item_hash   text not null,
  status      text not null default 'offered' check (status in ('offered','accepted')),
  created_at  timestamptz not null default now(),
  accepted_at timestamptz
);

create table alert_log (                  -- T2-2 only
  exam_id   uuid not null references exams(id) on delete cascade,
  kind      text not null,
  target_id uuid not null,
  sent_at   timestamptz not null default now(),
  primary key (exam_id, kind, target_id)
);

create table telegram_links (             -- T2-2 only
  code       text primary key,
  profile_id uuid not null references profiles(id) on delete cascade,
  created_at timestamptz not null default now(),
  expires_at timestamptz not null,
  used_at    timestamptz
);

-- RLS: enabled everywhere, no policies (service role only).
alter table profiles enable row level security;
alter table exams enable row level security;
alter table exam_secrets enable row level security;
alter table exam_participants enable row level security;
alter table submissions enable row level security;
alter table share_envelopes enable row level security;
alter table releases enable row level security;
alter table fallback_approvals enable row level security;
alter table print_runs enable row level security;
alter table custody_entries enable row level security;
alter table custody_tamper_backups enable row level security;
alter table handoffs enable row level security;
alter table alert_log enable row level security;
alter table telegram_links enable row level security;
```

---

# PART 8: API CONTRACT (FROZEN)

Base: `/api/v1`. Auth: `Authorization: Bearer <Supabase access token>`. JSON in/out.

## 8.0 Envelope and errors

```
success: { "ok": true,  "data": <T> }
failure: { "ok": false, "error": { "code": "<CODE>", "message": "<human text>", "details"?: any } }
```

| Code | HTTP | Meaning |
| :---- | :---- | :---- |
| UNAUTHENTICATED | 401 | no/invalid token |
| FORBIDDEN | 403 | wrong role / not in roster |
| NOT\_FOUND | 404 |  |
| VALIDATION | 422 | zod failure |
| CONFLICT | 409 | duplicate / wrong status |
| TOO\_EARLY | 425 | before T0 (`details.seconds_remaining`) |
| BAD\_SIGNATURE | 400 | signature or commitment check failed |
| DEMO\_DISABLED | 403 | `DEMO_MODE=false` |
| RATE\_LIMITED | 429 |  |
| NOT\_IMPLEMENTED | 501 | skeleton stub; allowed only for `phase T` routes that were not built (never for `C` after G2, never for `X` after H26.5) |
| INTERNAL | 500 |  |

## 8.1 Route table (44 routes; `routes.json` must match exactly)

Legend: `P` \= participant of that exam; `any` \= authenticated with a profile; **Ph** \= phase: `C` core, `X` Tier 1 extension, `T` Tier 2 (conditional).

| \# | Method | Path | Who | Ph | Request body | `data` |
| :---- | :---- | :---- | :---- | :---- | :---- | :---- |
| 1 | GET | /health | public | C |  | `{status:'ok', time}` |
| 2 | GET | /system/keys | public | C |  | `{beacon_pub, log_pub}` |
| 3 | POST | /enroll | authed, no profile | C | `{role, display_name, sign_pub, box_pub, centre_code?, city?, lat?, lng?, invite_code?}` | `Profile` |
| 4 | GET | /me | any | C |  | `Profile` |
| 5 | GET | /participants?role= | any | C |  | `Profile[]` |
| 6 | POST | /exams | authority | C | `{title, threshold_k, total_n, release_at, timelock_mode?, setter_ids[], custodian_ids[], centre_ids[]}` | `Exam` |
| 7 | GET | /exams | any | C |  | `Exam[]` |
| 8 | GET | /exams/:id | P | C |  | `ExamDetail` |
| 9 | POST | /exams/:id/open-collection | authority | C |  | `Exam` |
| 10 | POST | /exams/:id/submissions | setter (P) | C | `{section_label, envelope}` | `{id}` |
| 11 | GET | /exams/:id/submissions | authority | C |  | `Submission[]` |
| 12 | POST | /exams/:id/seal | authority | C | `SealRequest` | `Exam` |
| 13 | GET | /exams/:id/ciphertext | P (sealed+) | C |  | `{ciphertext_b64, ciphertext_sha256, merkle_root, num_questions, timelock}` |
| 14 | GET | /exams/:id/my-share | custodian (P) | C |  | `{envelope, share_sha256, claimed_at}` |
| 15 | POST | /exams/:id/my-share/claim | custodian (P) | C |  | `{claimed_at}` |
| 16 | GET | /beacon/exams/:id | P | C |  | `BeaconMessage` (200) or `TOO_EARLY` (425) |
| 17 | POST | /exams/:id/fallback/approvals | custodian (P) | C | `{signature}` | `{approvals, needed}` |
| 18 | POST | /exams/:id/releases | custodian (P) | C | `{share_sha256, envelopes:[{recipient_id, envelope}], signature}` | `{released_count, k}` |
| 19 | GET | /exams/:id/releases/mine | centre or authority (P) | C |  | `{k, released_count, items:[{custodian_id, envelope, share_sha256}]}` |
| 20 | GET | /exams/:id/release-status | P | C |  | `ReleaseStatus` |
| 21 | POST | /exams/:id/runs | centre (P) | C |  | `{run_no, seed_b64, auth_token, created_at}` |
| 22 | GET | /exams/:id/runs | authority (all) / centre (own) | C |  | `Run[]` |
| 23 | GET | /exams/:id/custody | P | C |  | `{entries, head_hash}` |
| 24 | POST | /exams/:id/custody | P | C | `{event_type, subject_hash?, note?, client_ts, nonce, signature}` | `CustodyEntry` |
| 25 | GET | /exams/:id/custody/verify | P | C |  | `{valid, length, head_hash, broken_at_seq?, reason?}` |
| 26 | POST | /exams/:id/handoffs | P | C | `{to_id, item_label, item_hash}` | `{code, qr_payload}` |
| 27 | GET | /handoffs/:code | any | C |  | `Handoff` |
| 28 | POST | /handoffs/:code/accept | the `to_id` | C | `{client_ts, nonce, signature}` | `{entry}` |
| 29 | POST | /exams/:id/attribute | authority | C | `{observations: Observation[]}` | `AttributionResult` |
| 30 | POST | /exams/:id/close | authority | C | `{reveal: Paper}` | `Exam` |
| 31 | GET | /public/exams/:id/commitment | public | C |  | `Commitment` |
| 32 | GET | /public/exams/:id/reveal | public (closed) | C |  | `Paper` |
| 33 | POST | /public/exams/:id/check-question | public | C | `{text}` | `CheckQuestionResult` |
| 34 | POST | /demo/exams/:id/tamper | authority, DEMO | C | `{seq, field:'note' | 'event_type', value}` | `{tampered:true, seq}` |
| 35 | POST | /demo/exams/:id/restore | authority, DEMO | C |  | `{restored:true}` |
| 36 | POST | /demo/exams/:id/set-release-in | authority, DEMO | C | `{seconds}` | `Exam` |
| 37 | GET | /exams/:id/mission | authority | X |  | `MissionData` |
| 38 | POST | /exams/:id/offline-kit | centre (P), sealed+ | X |  | `OfflineKit` |
| 39 | POST | /exams/:id/runs/confirm | centre (P) | X | `{run_nos:number[]}` | `{confirmed:number[]}` |
| 40 | POST | /exams/:id/attribute-token | authority | X | `{token}` | `TokenAttribution` |
| 41 | GET | /public/copies/:token | public | X |  | `CopyStatus` |
| 42 | POST | /me/telegram/link | any | T |  | `TelegramLink` |
| 43 | DELETE | /me/telegram | any | T |  | `{unlinked:true}` |
| 44 | POST | /demo/exams/:id/alert-test | authority, DEMO | T |  | `{sent:number, dry_run:boolean}` |

## 8.2 Types (agents generate matching zod schemas)

```ts
type UUID=string; type B64=string; type Hex=string; type ISO=string;
type Role='authority'|'setter'|'custodian'|'centre';
type ExamStatus='draft'|'collecting'|'sealed'|'released'|'closed';
type TimelockMode='beacon'|'drand';
type OptId='A'|'B'|'C'|'D';
type EventType='exam_created'|'collection_opened'|'section_submitted'|'exam_sealed'|'share_claimed'
 |'ciphertext_received'|'handoff_offered'|'handoff_accepted'|'beacon_observed'|'fallback_approved'
 |'share_released'|'bad_share_detected'|'key_reconstructed'|'copy_generated'|'attribution_run'|'exam_closed'
 |'offline_kit_issued'|'copy_confirmed'|'viewer_opened'|'relay_share_received'|'report_issued';

interface Envelope { from_pub:B64; nonce:B64; ct:B64 }
interface Profile { id:UUID; role:Role; display_name:string; sign_pub:B64; box_pub:B64; centre_code:string|null;
  city:string|null; lat:number|null; lng:number|null; telegram_linked:boolean }
interface Timelock { mode:TimelockMode; drand_chain_hash:string|null; drand_round:number|null; tlock_ct:string|null }
interface Exam { id:UUID; title:string; status:ExamStatus; timelock_mode:TimelockMode; threshold_k:number; total_n:number;
  release_at:ISO; assembler_id:UUID; num_questions:number|null; merkle_root:Hex|null; ciphertext_sha256:Hex|null;
  drand_round:number|null; sealed_at:ISO|null; closed_at:ISO|null; created_at:ISO }
interface RosterEntry { profile:Profile; role:Role;
  state:{ submitted?:boolean; claimed?:boolean; released?:boolean; ciphertext_received?:boolean; runs?:number } }
interface ReleaseStatus { k:number; n:number; beacon_open:boolean; beacon_kind:'time'|'quorum_override'|null;
  seconds_remaining:number;
  released:{custodian_id:UUID; display_name:string; released_at:ISO}[];
  pending:{custodian_id:UUID; display_name:string}[];
  fallback:{approvals:number; needed:number} }
interface ExamDetail { exam:Exam; roster:RosterEntry[]; my_role:Role; submissions_count:number; release:ReleaseStatus }
interface Submission { id:UUID; setter_id:UUID; section_label:string; envelope:Envelope; created_at:ISO }
interface SealRequest { ciphertext_b64:B64; ciphertext_sha256:Hex; merkle_root:Hex; num_questions:number;
  wrapped_shares:{custodian_id:UUID; envelope:Envelope; share_sha256:Hex}[];          // length === total_n
  timelock?:{ mode:TimelockMode; drand_chain_hash?:string; drand_round?:number; tlock_ct?:string } } // required only if exam is 'drand'
interface BeaconMessage { exam_id:UUID; release_at:ISO; issued_at:ISO; kind:'time'|'quorum_override'; signature:B64 }
interface Run { exam_id:UUID; centre_id:UUID; centre_code:string; run_no:number; status:'reserved'|'issued'; offline:boolean; created_at:ISO }
interface CustodyEntry { exam_id:UUID; seq:number; actor_id:UUID|null; actor_role:Role|'system';
  signer:'actor'|'server'; event_type:EventType; subject_hash:Hex|null; note:string|null;
  client_ts:string; nonce:string; signature:B64; prev_hash:Hex; entry_hash:Hex; created_at:ISO }
interface Handoff { code:string; exam_id:UUID; from_id:UUID; to_id:UUID; item_label:string; item_hash:Hex;
  status:'offered'|'accepted'; created_at:ISO; accepted_at:ISO|null }
interface Observation { pos:number; qid:string; option_order?:OptId[] }         // pos is 1-based displayed number
interface AttributionResult { verdict:'identified'|'ambiguous'|'no_match';
  candidates:{centre_id:UUID; centre_code:string; centre_name:string; run_no:number; score:number; matched:number; total:number}[];
  observations_used:number }
interface PaperQuestion { id:string; section:string; text:string; options:{id:OptId; text:string}[]; salt:B64 }
interface Paper { v:1; exam_id:UUID; title:string; sections:{label:string}[]; questions:PaperQuestion[] }
interface SetterSection { v:1; section_label:string; questions:{text:string; options:[string,string,string,string]}[] } // inside envelope
interface Commitment { exam_id:UUID; title:string; status:ExamStatus; merkle_root:Hex|null; ciphertext_sha256:Hex|null;
  sealed_at:ISO|null; release_at:ISO; closed_at:ISO|null; revealed:boolean }
interface CheckQuestionResult { status:'match'|'no_match'|'not_revealed'; qid?:string; position?:number;
  leaf_hash?:Hex; proof?:{hash:Hex; side:'L'|'R'}[]; root:Hex|null; root_verified?:boolean }

// ---- Tier 1 extensions ----
interface MissionData { exam:Exam; now:ISO; seconds_to_t0:number;
  centres:{ id:UUID; centre_code:string; display_name:string; city:string|null; lat:number|null; lng:number|null;
    state:'waiting'|'ciphertext_ok'|'offline_kit'|'unlocked'|'copy_issued'; runs:number; last_event_at:ISO|null }[];
  custodians:{ id:UUID; display_name:string; claimed:boolean; released:boolean }[];
  counters:{ centres_ready:number; centres_total:number; released:number; k:number; copies_issued:number };
  feed:CustodyEntry[];                                                     // newest first, max 20
  risk:{ score:number; level:'low'|'medium'|'high'; reasons:string[] };
  chain:{ valid:boolean; length:number; head_hash:Hex } }
interface OfflineKit { exam_id:UUID; issued_at:ISO; release_at:ISO; timelock:Timelock;
  ciphertext_sha256:Hex; merkle_root:Hex;
  custodians:{ custodian_id:UUID; display_name:string; sign_pub:B64; share_sha256:Hex }[];
  runs:{ run_no:number; seed_b64:B64; auth_token:string }[] }               // 3 reserved runs
interface RelayPayload { v:1; exam_id:UUID; custodian_id:UUID; centre_id:UUID; share_sha256:Hex; envelope:Envelope; signature:B64 }
interface TokenAttribution { centre_id:UUID; centre_code:string; centre_name:string; run_no:number; issued_at:ISO }
interface CopyStatus { valid:boolean; exam_title?:string; exam_status?:ExamStatus; issued_at?:ISO; merkle_root?:Hex|null }
interface SignedReport { v:1; exam_id:UUID; report_id:UUID; evidence_sha256:Hex; verdict:'identified'|'ambiguous'|'no_match';
  method:'ordering'|'token'|'manual'; centre_code:string|null; run_no:number|null; observations:Observation[];
  candidates:AttributionResult['candidates']; chain_head_hash:Hex; merkle_root:Hex|null; created_at:ISO;
  signer_id:UUID; signature:B64 }                                            // client-side artifact; not stored by the server

// ---- Tier 2 ----
interface TelegramLink { code:string; bot_username:string; deep_link:string; expires_at:ISO }
```

Question ids: assigned by the assembler as `q01, q02, ...` in section order then submission order.

## 8.3 Behaviour rules per route (the traps)

**Core:**

- **\#3 enroll:** `authority` needs `invite_code === AUTHORITY_INVITE_CODE`. `centre` needs a unique `centre_code`; `city` is optional for centres; `lat` and `lng` must be provided together or omitted together and range-checked when supplied. Non-centre enrollment requests must reject `centre_code`, `city`, `lat`, or `lng`, and non-centre profiles must not include centre-specific fields. One profile per user (CCR-8).
- **\#6 create:** `custodian_ids.length === total_n`; `2 ≤ k ≤ n ≤ 5`; `release_at` in the future; assembler \= caller; `timelock_mode` defaults to `beacon` (`drand` only when `VITE_ENABLE_DRAND` and T2-1 is built); generates `fp_master`; appends `exam_created`.
- **\#8 exam detail:** `ReleaseStatus.seconds_remaining` is `0` whenever `beacon_open` is `true` (including `quorum_override`), otherwise `max(0, ceil((release_at - now) / 1000))`. `RosterEntry.state` uses role-scoped fields with defaults always present (`authority`: `{}`; `setter`: `{ submitted: boolean }`; `custodian`: `{ claimed: boolean, released: boolean }`; `centre`: `{ ciphertext_received: boolean, runs: number }` where `runs` counts `issued` print runs only). `ReleaseStatus.fallback.needed` is total threshold `k`, and `fallback.approvals` is the current approval count (CCR-9).
- **\#10 submit:** only while `collecting`; one per (setter, section); appends `section_submitted` (subject\_hash \= sha256 of envelope `ct`).  
- **\#12 seal:** status `collecting`; wrapped\_shares custodians equal the roster; if the exam is `drand`, `timelock` is required, otherwise it must be absent. **The server never receives plaintext, the key, `K_a`, `K_b` or unwrapped shares.** Appends `exam_sealed`.  
- **\#13 ciphertext:** once sealed; returns `timelock` (public fields; mode `beacon` with null fields by default).  
- **\#15 claim:** sets `claimed_at`, appends `share_claimed` (server-attested).  
- **\#16 beacon:** signed message only if `now ≥ release_at` (kind `time`) or fallback approvals ≥ k (kind `quorum_override`); else `425` with `seconds_remaining`.  
- **\#17 fallback:** verify custodian signature; append `fallback_approved`.  
- **\#18 release:** reject unless beacon open; verify custodian signature and that `envelopes` has one entry for every centre in the roster plus the authority; one release per custodian; append `share_released`; at `released_count ≥ k` set status `released`.  
- **\#19 mine:** only items addressed to the caller, plus `share_sha256` commitments.  
- **\#21 runs:** centre only; beacon open else `425`; `run_no = max(existing run_no for this centre) + 1` (max 10); generates `auth_token`; status `issued`, `issued_at = now`; returns `seed_b64`; appends `copy_generated`.  
- **\#24 custody (client-signed):** allowed `event_type` only: `ciphertext_received`, `beacon_observed`, `key_reconstructed`, `bad_share_detected`, `viewer_opened`, `relay_share_received`, and `report_issued` (authority only). Signature is checked against the actor's `sign_pub`, else `BAD_SIGNATURE`. All other events are server-attested.  
- **\#26/\#28 handoff:** offer is server-attested; accept requires the `to_id` signature. `code` \= 8 base32 chars; `qr_payload = sealedtime://handoff/<code>`.
- **\#27 handoff lookup:** public capability-based access (no auth, enrollment, or exam-membership check); rate-limited (`30/min/IP`) with `:code` redacted from request logs; `:code` must match `^[A-Z2-7]{8}$` (no lowercase normalization, else `422 VALIDATION`); unknown well-formed code returns `404` `{ valid: false, message: "Handoff code not found." }`; `offered` and `accepted` handoffs return `200` `{ ok: true, data: Handoff }` with only `Handoff` fields; future expiry/revocation requires a separate approved lifecycle decision and migration (CCR-13).
- **\#29 attribute:** candidates \= **all** `print_runs` rows (reserved and issued); `identified` if top score ≥ 0.9 **and** (top − second) ≥ 0.2; `no_match` if top \< 0.5; else `ambiguous`; min 3 observations else `VALIDATION`; appends `attribution_run`.  
- **\#30 close:** status `released`; server recomputes the Merkle root from `reveal` and compares (mismatch means `BAD_SIGNATURE`); must successfully persist `reveal_json` before setting `status = 'closed'`; appends `exam_closed`.
- **\#31 commitment:** public metadata only (never selects or exposes `reveal_json`, `ciphertext_b64`, or `exam_secrets`); `Commitment.revealed = (exam.status === 'closed')` (CCR-10).
- **\#32 reveal:** public; validate exam UUID before DB access; missing exam returns `404 NOT_FOUND`; existing exam with `status !== 'closed'` returns `409 CONFLICT`; closed exam with null or `paperSchema`-invalid `reveal_json` returns `500 INTERNAL` (never include raw/invalid `reveal_json` in errors or logs, and never select or expose private exam fields); closed exam with valid `reveal_json` returns `200 OK` with the validated `Paper` (CCR-11).
- **\#33 check-question:** normalise (NFC, trim, collapse whitespace, case-insensitive); return Merkle proof and `root_verified`; before close `not_revealed`.  
- **\#34-36 demo:** `DEMO_MODE=false` gives `403 DEMO_DISABLED`. Global `authority` role required (no exam-participant or assembler requirement). **\#34:** `{ seq: integer >= 1, field: 'note' | 'event_type', value: non-empty string }` -> `{ tampered: true, seq }`; copies original `custody_entries` row to `custody_tamper_backups` then mutates **without** recomputing hashes; if `(exam_id, seq)` already has a backup, returns `409 CONFLICT` (`"Custody entry already has a tamper backup"`) leaving backup and custody row unchanged. **\#35:** `{ restored: true }`, restoring saved original row(s) from `custody_tamper_backups` and removing backups; if the exam has no backup rows, returns `409 CONFLICT` (`"No custody tamper backup exists for this exam"`) without modifying custody rows (CCR-14). **\#36:** `seconds` must be an integer `>= 0` (`422 VALIDATION`); allowed while status ≤ `sealed` (beacon mode) and while status ≤ `collecting` (drand mode), else `409 CONFLICT` (CCR-12).

**Tier 1:**

- **\#37 mission:** authority only. `centres[].state` priority: `copy_issued` (≥1 issued run) \> `unlocked` (a `key_reconstructed` event by that centre) \> `offline_kit` (`offline_kit_issued`) \> `ciphertext_ok` (`ciphertext_received`) \> `waiting`. `risk.score` (cap 100): \+25 if the chain is invalid; \+15 per `bad_share_detected` (max 30); \+10 per handoff offered more than 10 minutes ago and not accepted (max 20); \+10 if `release_at − now < 10 min` and any centre is still `waiting`; \+10 if any fallback approval exists. Level: `<25` low, `<60` medium, else high. `reasons[]` lists each rule that fired in plain English.  
- **\#38 offline-kit:** centre only, status ≥ `sealed`. Reserves the next 3 run numbers (status `reserved`, `offline = true`, each with `auth_token`), never exceeding 10 total runs; returns seeds and tokens, the custodians' `sign_pub` and `share_sha256`, and timelock info. **Idempotent:** if the centre already holds reserved runs, return the same ones. Appends `offline_kit_issued`.  
- **\#39 runs/confirm:** marks the given reserved runs `issued` (`issued_at = now`) and appends `copy_confirmed` for each. Unknown or non-reserved run numbers give `VALIDATION`.  
- **\#40 attribute-token:** authority only; looks up `auth_token` in `print_runs`; `NOT_FOUND` if unknown; appends `attribution_run` (note `method=token`).  
- **\#41 public copies:** rate limit 30/min/IP. Unknown token returns `200 {valid:false}`. **Never returns centre or run.**

**Tier 2 (build only on trigger):**

- **\#42 telegram link:** 15-minute code; `deep_link = https://t.me/<TELEGRAM_BOT_USERNAME>?start=<code>`. A long-polling loop (only when `TELEGRAM_POLLING=true`, on exactly one instance) handles `/start <code>`: sets `telegram_chat_id`, marks the code used, replies "Linked as \<display\_name\>". **\#43** clears `telegram_chat_id`.  
- **\#44 alert-test:** sends a `custom_test` message to linked participants (or writes only `alert_log` when `ALERTS_DRY_RUN`).  
- **Alerts policy:** status text only (exam title, time, counts); **never** keys, shares, questions or tokens. Kinds: `t_minus_10`, `t_minus_2`, `t_zero` (custodians, authority; `t_zero` also centres), `quorum_reached`, `bad_share`, `chain_invalid`, `attribution_done` (authority). Idempotent via `alert_log (exam_id, kind, target_id)`; scheduler every 15 s.

## 8.4 Custody chain rules

```
genesis prev_hash = 64 zeros
entry_hash = SHA256_hex( exam_id|seq|prev_hash|actor_id_or_system|signer|event_type|subject_hash_or_empty|client_ts|nonce|signature )
seq starts at 1; the server computes seq and prev_hash; on unique violation retry (max 5)
signer 'actor'  -> signature verified against the actor's sign_pub
signer 'server' -> signature by LOG key over the same §6.6 custody message
verify: recompute every entry_hash and link; check signatures; first mismatch gives broken_at_seq
```

The Custody page **also verifies locally** (`verifyChain`) so the demo shows "don't trust the server". Offline-queued client events keep their original `client_ts` and are appended in arrival order when flushed.

## 8.5 Roles and visibility

Participants see the exam, roster (public keys only), custody log, release status, ciphertext. Only the authority sees submissions, attribution, close, mission, demo routes. A user cannot access an exam they are not in (`FORBIDDEN`).

---

# PART 9: FRONTEND SPEC (UX, ANIMATION, PAGES)

## 9.1 Design system

- **Theme "vault":** `ink #070A12`, `panel #0D1220`, `line #1E2740`, `text #E6ECFF`, `muted #8A94B8`, `primary #7C5CFF`, `cyan #22D3EE`, `success #34D399`, `warn #FBBF24`, `danger #F43F5E`. **Paper Mode** (print view, viewer paper area, report print) is light: white background, near-black text.  
- **Fonts (free, self-hosted via `@fontsource`):** Space Grotesk (headings), Inter (body), JetBrains Mono (hashes/codes).  
- **Shapes:** 16px radius cards, 1px `line` borders, soft glow on primary actions, subtle grain overlay.  
- **Core components:** Button (magnetic hover), Card, StatusChip, Stepper, HashChip (truncate \+ copy), CountdownDigits (flip), QuorumMeter (orbs), RoleBadge, EmptyState, Skeleton, ConfirmHold, Toast (sonner), Drawer, ChainBlock, **ShieldCard** (Attack Lab), **RiskGauge**, **RadarMap**, **QrBox**, **ScanDialog** (camera \+ paste).  
- **Motion rules:** 150-250 ms micro-interactions; 600-900 ms "moments"; framer-motion for UI state; GSAP ScrollTrigger and Lenis on the landing page only; honour `prefers-reduced-motion`; animate transform/opacity only.  
- **UX rules:** every page shows its **next step** banner; plain-language status; every async action has loading, success, error; error codes map to human sentences; copy-to-clipboard on every hash; role pages mobile-responsive; no raw JSON (except Demo Control and the Attack Lab evidence drawer); **offline states are explicit** ("Offline: codes will sync later").  
- **Performance:** landing Lighthouse performance ≥ 80 desktop; 60fps scroll; lazy-load OCR.

## 9.2 Pages (all must exist as shells in the skeleton)

| Route | Owner | Role | Purpose and key UI | Signature animation |
| :---- | :---- | :---- | :---- | :---- |
| `/` | B | public | Landing (§9.3) | Scroll story |
| `/auth` | B | public | Sign up/in, role select, **keygen**, identity export/import; centres pick a city and coordinates (browser geolocation or manual entry) | Keys materialise |
| `/app` | A | any | Role redirect \+ onboarding | Page transitions |
| `/app/exams` | A | authority | Exam list; "New exam" drawer: title, k/n (2-of-3), release chips (+2/+5 min, custom), roster pickers | Card stagger |
| `/app/exams/:id` | A | P | **Command Center**: stepper, T0 countdown, roster grid, QuorumMeter, custody feed, actions | Orbs fill, unlock sweep |
| `/app/exams/:id/mission` | A | authority | **Mission Control** (§9.5) | Radar pings |
| `/app/exams/:id/seal` | A | authority | **Seal Ceremony** (§9.4) | Shards to custodians |
| `/app/exams/:id/attack-lab` | A | authority, DEMO | **Attack Lab** (§9.6) | Shields blocking |
| `/app/exams/:id/custody` | A | P | **Custody Chain**: blocks, local \+ server verify, head hash, Handoff modal (QR/scan/paste), tamper state | Link snaps red |
| `/app/exams/:id/verify` | B | authority | **Leak Verifier** (§9.8) | Scan-line, confidence ring |
| `/app/exams/:id/report` | B | authority | **Signed Report**: result, observations, candidates, chain excerpt, Merkle root, signature; "Verify signature"; "Print / Save as PDF" | Stamp animation |
| `/app/setter/:examId` | B | setter | Question editor (4 options), JSON/CSV paste, validation, "Encrypt and submit", receipt hash | Letters scramble |
| `/app/custodian/:examId` | B | custodian | **Share vault**: claim, backup, beacon watcher, hold-to-release, fallback in a danger zone, **Relay tab**: choose a centre, show **QR \+ text code** (`ST1.`) | Orb leaves vault; QR forms from shards |
| `/app/centre/:examId` | B | centre | Locked paper (ciphertext \+ hash chips), countdown, share meter, unlock, decrypt, "Matches public commitment", **Generate copy**, links to Print, Viewer, Offline | Lock shake, unlock sweep |
| `/app/centre/:examId/offline` | B | centre | **Offline Kit**: download status, **scan or paste relay codes**, k-of-n meter, offline unlock, pending-sync queue | Codes fly into meter |
| `/app/centre/:examId/print/:run` | B | centre | **Paper Mode**: only the paper, numbered questions, options, ref tags, **authenticity QR in a corner**, no centre/run text | Print-ready |
| `/app/centre/:examId/viewer/:run` | B | centre | **Secure Viewer** (§9.7) | Watermark shimmer |
| `/verify/:examId` | A | public | **Public Verify**: commitment card, "Check a question", Merkle proof path | Proof path lights |
| `/c/:token` | A | public | **Copy authenticity**: "Official copy", exam title, issue time, root; invalid state | Seal stamp |
| `/security` | A | public | Threat model table, guarantees per layer, **What we don't solve** (§2.5), beacon pubkey \+ "verify sample message in browser" | Card flips |
| `/demo` | A | authority | Demo Control: set release in N s, tamper, restore, presenter notes, stopwatch | n/a |
| `/app/settings` | A | any | **T2-2 only:** Telegram link (deep link \+ QR); shell otherwise | n/a |

## 9.3 Landing page (Person B; P2 \+ P6)

Lenis \+ GSAP ScrollTrigger pinned storytelling; sticky glass navbar with "Launch demo" and "Verify a paper".

1. **Hero:** headline **"A question paper that can't leak early, and can't leak anonymously."** Animated vault ring with three orbiting key shards; live countdown (to the next demo T0, else a labelled sample); gradient mesh \+ grain; CTAs "Watch it unlock" and "Open the app".  
2. **Single point of failure:** paper icon with arrows from "storeroom, printer, courier, WhatsApp"; counters only with **verified, cited** statistics.  
3. **Seal:** the paper shatters into shards flying to 5 custodian avatars; "No single person holds the key."  
4. **Time-lock:** clock ring fills; padlock opens only at scrub end; "The key does not exist until T0."  
5. **Fingerprint:** three paper cards with shuffled lists; diffs highlight.  
6. **Live sandbox (real):** pick a centre \+ run; see its order from the **real** `fingerprint()` on a public sample paper (labelled "sandbox").  
7. **Custody chain:** blocks link; one breaks red.  
8. **Honest limits \+ CTA:** flip cards (printer insider, collusion, simulated beacon, centre-level attribution), "Open the demo", GitHub link, paper link (placeholder until published). Footer: team names, college, mini-project code BCY586. **No fabricated claims or logos.** (Cut Ladder \#2 collapses sections 6 to 8.)

## 9.4 Seal Ceremony (Person A; critical)

1. **Review** submissions: decrypt locally; counts per section; questions behind a "peek" toggle.  
2. **Assemble and validate:** ids `q01...`, 4 options each, no duplicate ids, min 6 questions (demo).  
3. **Encrypt:** generate key and salts; `encryptPaper`; ciphertext hash chip.  
4. **Split and wrap:** `splitKey(key, n, k)`; wrap each share to its custodian; compute `share_sha256`; shards animation. *(T2-1 adds a time-lock step here.)*  
5. **Commit:** `buildMerkle`; show the root as a big HashChip; "this will be public".  
6. **Upload and wipe:** POST `/seal`; `wipe(key, shares...)`; "Key destroyed on this device".

## 9.5 Mission Control (Person A)

Authority big-screen view, polling `/mission` every 2 s.

- **Radar map (default, no external tiles, works offline):** dark grid with rings; each centre is a dot placed from lat/lng (normalised to the bounding box of the exam's centres, with padding) and labelled; colour by state (waiting grey, ciphertext\_ok blue, offline\_kit amber, unlocked green, copy\_issued violet); ping animation on change. Centres without coordinates sit in a legend row.  
- **T-minus:** big flip digits; sweep at T0. **Counters:** centres ready n/N, custodians released k/n, copies issued.  
- **Event feed:** newest first, animated, plain-language lines ("Centre B unlocked the paper").  
- **Risk gauge:** dial with the score and `reasons[]`. **Chain badge:** "Custody chain: valid, 41 entries, head ".  
- Buttons: "Open Attack Lab", "Open Custody".

## 9.6 Attack Lab (Person A)

A "red-team console": danger-red accent, terminal-style header. Each **ShieldCard** shows the attack, attacker model, defence layer, expected and actual outcome, verdict chip, and an **evidence drawer** (HTTP status, error code, hashes). Buttons: **Run**, **Run all**. A scoreboard animates at the end. **Export JSON** saves `attack-report-<exam>-<ts>.json` for the paper. Cards disable with a reason when the exam state does not allow them.

| ID | Attack | Defence layer | Method | Needs | Expected verdict |
| :---- | :---- | :---- | :---- | :---- | :---- |
| A1 | Open before T0: ask for the beacon; try to decrypt the live ciphertext with a random key | Time gate \+ AES-GCM | API \+ client | sealed exam, before T0 | **BLOCKED** (425; decrypt fails) |
| A2 | Forged beacon (random key) and a beacon replayed from another exam | Beacon signature \+ exam binding | client (`verify`) | none | **BLOCKED** |
| A3 | Rogue custodian releases a corrupted share | Share commitments | local simulation with real crypto | none | **DETECTED**; a valid quorum still unlocks |
| A4 | Tamper with the ciphertext in transit | Hash commitment \+ AES-GCM | client on live ciphertext | sealed exam | **DETECTED** |
| A5 | Forge a custody entry (wrong key) | Signatures | API (`POST /custody`) | any exam | **BLOCKED** (`BAD_SIGNATURE`) |
| A6 | Edit a past custody entry | Hash chain | API (`demo tamper`, verify, `restore`) | any exam | **DETECTED** at exact `seq` |
| A7 | Claim a fake "guess paper" matches the real paper | Merkle commitment | API (public check) | closed exam | **BLOCKED** (`no_match`); a real question returns `match` |
| A8 | Two centres splice their copies | Fingerprinting | local simulation (200 trials) | none | **Reported honestly**: `NARROWED` (top two are the colluders), `PARTIAL` (a colluder is top), or `FAILED`, with percentages |

Scoreboard text: "N blocked, M detected, 1 reported honestly (collusion)". Computed from actual results; **never hard-coded**.

## 9.7 Secure Viewer, authenticity QR, offline relay, signed report (Person B)

- **Secure Viewer:** renders the fingerprinted paper for on-screen use with a tiled, diagonal, low-opacity **watermark** (§6.13) updating each second; blurs the paper and shows "Return to the exam tab" when the window loses focus or the tab is hidden; blocks right-click, copy, and print (`@media print { display:none }`). Posts `viewer_opened`. Note: "Deterrent only. A camera can still capture the screen."  
- **Authenticity QR:** the print view and viewer show a QR to `/c/<token>` (`QrBox`, error-correction M).  
- **Offline Kit page:** "Download kit" (online, before T0) saves the kit, ciphertext and roster keys to IndexedDB (`idb-keyval`). At T0, **ScanDialog** (camera via `html5-qrcode`, or paste text) accepts `ST1.` codes; each is verified (signature, commitment, correct centre, not duplicate) and counted; at k valid shares the centre unlocks. Copies generated offline use the kit's reserved seeds and tokens. Events (`relay_share_received`, `key_reconstructed`) are queued and flushed when online, then `runs/confirm`. **Do not reload the page while offline** (no service worker unless T2-3 is built): the demo keeps the tab open.  
- **Custodian Relay tab:** after the custodian verifies the beacon and holds a valid share, choose a centre, generate the `ST1.` payload (§6.11), show **QR \+ copyable text**.  
- **Signed Report:** built from the Verifier result. Print-styled (`@media print`): report id, evidence hash and thumbnail (from memory only), observations table, candidate scores, verdict, custody chain excerpt (last 10 entries) with head hash, Merkle root, authority signature (hex), "How to verify", and a **Verify signature** button. "Print / Save as PDF" calls `window.print()`. Posts `report_issued`.

## 9.8 Verifier (Person B)

Modes: **Photo** (Tesseract.js, self-hosted), **Paste text**, **Manual tags**, **QR token** (decode the QR from the photo or a camera frame via `html5-qrcode`; calls route \#40). Result card shows Centre \+ run \+ confidence ring; if ordering and token agree, a green "Corroborated" chip; if they disagree, an amber "Conflict, investigate" chip. "Create signed report" opens the Signed Report page.

---

# PART 10: ANTIGRAVITY OPERATING MANUAL

## 10.1 `AGENTS.md` (commit at repo root; mirror into Antigravity rules if available)

```
# SealedTime Agent Constitution (read EVERY task)
1. Source of truth: docs/MASTER_PROMPT.md. Re-read the sections named in your brief BEFORE coding.
2. Frozen: routes (§8.1), schemas (§8.2), DB (§7), crypto (§6), stack (§5.1). Do not rename, add or remove them.
   If you think a contract is wrong, STOP and report. Do not "fix" it.
3. Ownership: edit only the directories your brief lists.
4. Crypto: only tweetnacl, shamir-secret-sharing, WebCrypto (and tlock-js only after spike S1 = GO). NEVER write your own cipher/KDF/RNG.
   NEVER log or persist plaintext papers, AES keys, shares, or secret keys outside the specified places.
5. The server never receives plaintext paper, AES key, or unwrapped shares.
6. No mock data in tracked files. Mocks live only in gitignored apps/web/src/mocks/. No lorem ipsum, no hard-coded fake users.
7. Free services only. No paid APIs.
8. Every route you implement has: zod validation, role guard, error envelope, a smoke line in scripts/smoke.sh.
9. UI follows §9 (tokens, motion, states). Every async action has loading/success/error. Respect prefers-reduced-motion.
10. UNVERIFIED libraries (§14.1): never use an API you have not read in the package's own README/types. If unsure, stop and ask.
11. Respect the time budget in your brief. If you will exceed it by 50%, stop and report what remains.
12. Finish by running: npm run check && npm run test. Paste the output in your report.
13. Keep changes small. No unrelated refactors. No dependencies outside §5.1 without asking.
14. Report using the template in MASTER_PROMPT §10.4.
```

## 10.2 Antigravity usage tips (free-tier realities)

- **Planning mode** for multi-file tasks; **Fast** for tiny fixes. Always request the plan and walkthrough artifacts.  
- Ask the agent to **verify UI in its browser** and attach screenshots or a recording; paste the summary to the Owner.  
- Free quotas may throttle. Keep briefs ≤ 45 minutes, one agent per branch, 20% time buffer. If throttled, switch to a smaller task or another allowed model and tell the Owner (it triggers a Time Check).  
- If Antigravity supports workspace rules/workflows (a `.agent/` folder), mirror `AGENTS.md` there; check the IDE's customization settings.

## 10.3 Brief template (the Owner writes one per task)

```
TASK <Phase>-<n>: <title>            Branch: PersonX/<feature>        Budget: <minutes>   Time left (last stated): <T h>
READ FIRST: docs/MASTER_PROMPT.md §<list> and AGENTS.md. Restate the acceptance criteria before you start.
GOAL: <one sentence>
FILES YOU MAY TOUCH: <paths>          FILES YOU MUST NOT TOUCH: <paths>
CONTRACT REFS: <route numbers / types / crypto sections>
STEPS: 1) ... 2) ... 3) ...
ACCEPTANCE CRITERIA (all must be demonstrably true):
  - ...
TESTS TO ADD/RUN: <exact commands>
DO NOT: change any frozen contract; add routes; add dependencies; leave TODOs; commit mocks; invent library APIs.
REPORT: use the §10.4 template.
```

## 10.4 Report template (Antigravity ends every task with this)

```
1. Acceptance criteria restated (copy) and status of each: PASS / FAIL
2. Files changed (list)
3. Contracts touched: routes #, types, crypto sections (confirm no deviation)
4. Commands run + output of: npm run check ; npm run test ; <task-specific>
5. Evidence: curl outputs / screenshots / walkthrough summary
6. Time used vs budget
7. Deviations, doubts, not done
```

## 10.5 Owner Verification Protocol (run on every report)

| \# | Check | Fail if |
| :---- | :---- | :---- |
| V1 Scope | files changed ⊆ allowed list | edits outside ownership |
| V2 Contract | routes/fields/types match §8 exactly; no extras | any rename, missing field, extra route |
| V3 Crypto | only §6 primitives; formats exact (§6.3, §6.6, §6.11) | custom crypto, wrong format, wrong AAD |
| V4 Security | no secrets in code; service key server-only; keys not logged; zod on all inputs; role guards; rate limits on public routes | any violation |
| V5 Tests | command output pasted and green; new smoke lines | claimed but not shown |
| V6 UI | screenshots/walkthrough show loading, success, error, **and offline** states; matches §9 | missing states, off-theme |
| V7 Time | within the brief's budget; Time Check current | over 125% or stale check (run the Re-plan procedure) |
| V8 Git | right branch name, small commit, no `.env`, no tracked mocks | any |
| V9 Core intact | core E2E still green after the change | any core regression (BLOCK) |
| V10 Paper | artifact captured for this gate (§13.5) | missing |

Verdicts: **PASS**, **FIX** (numbered defects \+ ready fix prompt), **BLOCK**.

## 10.6 Drift Check (every \~90 min per person)

Ask Antigravity: "List the routes you implemented (method \+ path) and the exact fields of each response. List every place the code differs from MASTER\_PROMPT §8." The Owner compares to §8, and also asks for `npm run contract-check` and `git diff --stat main`.

## 10.7 Tier 1 acceptance criteria (the Owner copies these into briefs)

| Feature | Acceptance (all demonstrable) |
| :---- | :---- |
| **X1 Attack Lab** | 8 cards; every verdict is computed from real results; A8 shows percentages; **Run all** works; JSON export downloads; cards disable with a reason when state does not fit; no card is hard-coded to pass |
| **X2 Mission Control** | Route \#37 per §8.3; page polls every 2 s; dots change colour on events; works with no external requests; risk reasons appear after a tamper; usable at 1366×768 and on a phone |
| **X3 Authenticity** | Print-view QR scans to `/c/:token`; valid shows title and issue time **without** centre/run; invalid shows the invalid state; verifier token mode returns centre \+ run; mismatch with ordering shows the "Conflict" chip |
| **X4 Secure viewer** | Watermark visible and changes each second; blur on focus loss (Playwright test); `viewer_opened` appears in custody; print view has no identifiers except the QR |
| **X5 Offline relay** | Kit downloads and persists; with the API blocked, the centre accepts k relay codes (scan or paste), verifies signatures and commitments, unlocks, generates a copy with a reserved seed and token; events sync after reconnect; invalid, duplicate and wrong-centre codes are rejected with clear messages |
| **X6 Signed report** | Evidence hash equals SHA-256 of the original bytes; the signature verifies client-side; a changed field fails verification; print view fits a page without cutting the signature; `report_issued` recorded |

---

# PART 11: QUALITY GATES, E2E, MOCK PURGE

## 11.1 Definition of Done per task

Acceptance criteria met; `npm run check` and `npm run test` green; smoke line added; no TODO/console.log; UI states present; PR reviewed by the other person; **core E2E green** (after G8).

## 11.2 Gates

- **I1 (H10):** enroll, create exam, submit; routes 1-22 implemented; crypto vectors pass.  
- **G6 (H20):** I2 and I3 passed; every core Must page works on the real backend; STATUS current.  
- **G8 / I4a (H24):** core green on the deployed build; **`v1.0-core` tagged**.  
- **X1 (H30):** Tier 1 features working on the real backend (§4.3).  
- **FREEZE (H32):** no new features; Time Check run; Tier 2 decision recorded.  
- **I4 (H34):** extended E2E \+ Playwright \+ purge \+ secrets green on the deployed build.

## 11.3 `scripts/e2e.ts` (real flow, no stubs; local or deployed API)

**Core (steps 1-12):**

1. Create users via the Supabase Admin API (authority, 2 setters, 3 custodians, 3 centres with lat/lng) and enroll with generated identities.  
2. Authority creates exam (k=2, n=3, T0 \= now \+ 25 s); opens collection.  
3. Setters submit encrypted sections; authority assembles and seals (`packages/crypto`).  
4. Assert the DB holds no plaintext (search ciphertext/envelopes for known question text).  
5. Custodians claim; assert early beacon returns 425 and early release is rejected.  
6. At T0 two custodians release (third offline); status becomes `released`.  
7. Each centre fetches releases, verifies commitments, combines, decrypts; Merkle root equals commitment.  
8. Each centre generates run 1 (centre B also run 2); orderings pairwise different; each response has a unique `auth_token`.  
9. Build 8 observations from centre B run 2; `attribute` returns `identified`, centre B, run 2\.  
10. Custody verify passes; tamper via the demo route; verify fails at that seq; restore; passes.  
11. Close with reveal; root verified; public check matches a real question and rejects a fake.  
12. Exit non-zero on any failure; print a summary table. **Extended (steps 13-18; print "SKIPPED (CUT)" for a feature cut by the Time Check):**  
13. **Offline relay:** a centre requests the kit, then the test **blocks API access** for that client; custodians produce relay payloads; the centre verifies, combines k shares, decrypts, generates a copy with a reserved seed; reconnect; `runs/confirm` succeeds; wrong-centre, tampered and duplicate payloads are rejected.  
14. **Token attribution:** `attribute-token` with centre B's token returns centre B and the right run; `GET /public/copies/:token` returns `valid:true` with no centre/run fields; a random token returns `valid:false`.  
15. **Mission:** `/mission` risk is low on a clean exam; after the tamper step it contains a chain reason and level ≥ medium; restore returns it to low.  
16. **Viewer event:** a centre posts `viewer_opened` with a valid signature; an invalid one is rejected.  
17. **Signed report:** build a report with `msg.report`, sign, verify locally; a changed field fails; post `report_issued` (accepted); a non-authority attempt is rejected.  
18. **Attack Lab programmatic run:** execute A1 to A8 headlessly through the same functions the UI uses; assert verdicts; write `attack-reports/*.json`. **Tier 2 (only if built):** 19 drand (decrypt fails before the round, succeeds after); 20 alerts dry-run (writes `t_minus_10`, `quorum_reached` once; no secrets in message templates).

## 11.4 Pre-push gate (before merging to `main`; mandatory before the final push)

| Step | Command | Pass |
| :---- | :---- | :---- |
| Lint \+ types | `npm run check` | 0 errors |
| Unit | `npm run test` | green, crypto vectors pass |
| Contract | `npm run contract-check` | registered routes \=== `routes.json`; no `C` route returns 501; no `X` route returns 501 after H26.5 |
| Smoke | `bash scripts/smoke.sh` | all OK |
| Build | `npm run build` | web \+ api build |
| **Final:** E2E | `npm run e2e` | green on the deployed build (steps 1-18) |
| **Final:** UI | `npx playwright test` | landing, centre unlock, verifier, attack lab run-all, mission renders, viewer watermark \+ blur, `/c/:token` |
| **Final:** Mock purge | `npm run purge:mocks` | no findings |
| **Final:** Secrets | `npm run scan:secrets` | none |
| Stats | manual | every shown statistic has a verified source link or is removed |
| Core intact | core E2E (1-12) | green after every extension merge |

## 11.5 Mock policy and purge

- **No mock data is ever tracked in git.** `npm run mocks:gen` builds MSW handlers and fixtures from the zod schemas into **gitignored** `apps/web/src/mocks/` and `apps/web/public/mockServiceWorker.js`.  
- Loading (builds never break when the folder is absent):

```ts
const mocks = import.meta.glob('./mocks/browser.ts');
if (import.meta.env.DEV && import.meta.env.VITE_USE_MOCKS === 'true') await mocks['./mocks/browser.ts']?.();
```

- Once a route passes its smoke test, the page using it switches to the real API.  
- `purge-mocks.sh` fails if tracked files under `apps/` or `packages/` contain: `faker`, `lorem`, `John Doe`, `mockServiceWorker`, `VITE_USE_MOCKS=true`, `// MOCK`, `TODO`, `FIXME`, `console.log`; or if `git ls-files | grep -i mock` returns anything except `scripts/mocks-gen.ts`.  
- **Demo data is real data:** `seed-demo.ts` and `reset-demo.ts` call the real APIs and write identity files to gitignored `demo-identities/`. `scripts/eval/*` use synthetic simulation inputs and are labelled as such. The Attack Lab's local simulations use the real crypto functions with generated data.

---

# PART 12: DEMO AND EXPO KIT

## 12.1 Rig (practice on this exact setup)

| Device | Roles shown |
| :---- | :---- |
| Presenter laptop (projector) | Authority: **Mission Control**, Command Center, Attack Lab, Custody, Verifier |
| Laptop 1 | Centre A \+ (second browser profile) Custodian 1 |
| Laptop 2 | Centre B \+ Custodian 2 |
| Laptop 3 | Centre C (Offline Kit page open; **Wi-Fi turned off after the kit is downloaded**) |
| Phone | Custodian 3 relay QR / photo capture / Verifier (authority identity imported) |
| Phone hotspot for internet; warm up Render 5 min before; keep a **local run** of the full stack as fallback. |  |

## 12.2 Demo script (6 minutes; the 4-minute cut is Acts 1, 3, 5, 6\)

**Act 1: Seal and distribute (45 s).** Mission Control on the projector: three centres on the radar turn blue as ciphertext arrives. Show the sealed exam and the Merkle root. **Act 2: Try to break it (75 s).** Attack Lab, **Run all**. Point at A1 (cannot open early), A4 (tampered ciphertext), A6 (edited log, flagged at entry \#N). **Show A8 candidly:** "colluding centres partially confuse us; here is the measured rate; Tardos codes are the next step." **Act 3: Release at T0 (75 s).** Custodian 3 stays offline; Custodians 1 and 2 release; quorum fills; Laptops 1 and 2 unlock together; show different orderings. **Act 4: A centre with no internet (60 s).** Laptop 3, Wi-Fi off: two phones show relay QR codes; Laptop 3 scans (or pastes); chip "Unlocked offline"; generate a copy; the sync queue shows pending events. **Act 5: The leak (120 s).** Photograph Laptop 2's print view with the phone: Verifier extracts, shows scan overlay, **Centre B, run 2**. Scan the copy's QR: `/c/:token` says "Official copy", and token attribution corroborates. Show a Secure Viewer screen photo with the watermark. Open the **signed report** and print to PDF. **Act 6: Honest close (30 s).** `/security`: printer insider, centre-level attribution, collusion, simulated beacon. "Our paper reports these numbers." **Bonus (30 s):** after close, paste a "guess paper" question on `/verify/:examId`. *If Tier 2 was built:* Telegram buzz in Act 3 (T2-2); drand chip in Act 1 and A1 (T2-1).

## 12.3 Expo behaviours

- **30-second pitch:** "Paper leaks cancel exams for lakhs of students. SealedTime makes the paper unreadable until the exam second, and makes any leak traceable. Watch." Then straight to the demo; no slides first.  
- **90-second loop:** pre-sealed exam with T0 \= now \+ 60 s via `scripts/reset-demo.ts` (\< 60 s to re-seed).  
- Poster with QR codes to `/verify/:examId` and `/security`. Backup **screen-recorded video** of the full demo.  
- **Rehearsals:** 3 clean full runs plus 1 **chaos run** (kill Wi-Fi mid-demo; fall back to the local stack).  
- Everyone explains every layer (§2.2) in one minute.

## 12.4 Judge Q\&A (answers pre-agreed)

- **Printer insider?** The window shrinks to minutes after T0 and attribution is certain to centre and run; residual risk remains.  
- **Collusion?** Permutation fingerprints weaken; we measured it (§13, E5) and show it live (A8). Tardos codes are future work.  
- **Beacon down?** Quorum-approved override, logged.  
- **Trustless?** No. The prototype beacon is simulated; a public timelock (drand) is the upgrade path (built only if Tier 2 shipped).  
- **Why not blockchain?** A signed hash chain plus a pre-exam Merkle commitment give tamper evidence without the cost; the log head can be anchored later.  
- **Custom crypto?** None. Vetted libraries only.  
- **Can a leaker remove the watermark/QR?** Yes; that is why the ordering fingerprint is the real channel.  
- **Offline relay limits?** The kit must be downloaded before T0, and custodians must be online or present to show codes.  
- **Novelty?** The integrated architecture, a threat model for the exam-leak setting, and measured results, not new primitives.

---

# PART 13: RESEARCH PAPER PLAN

## 13.1 Positioning

Working title: *SealedTime: Threshold Release and Leak Attribution for Examination Papers*. The contribution is **systems and evaluation**, not new primitives. Target a student conference or workshop (or a preprint); **check each venue's call, format and deadline yourselves; none is assumed here.** Paper writing happens after the expo; the build only **captures artifacts**.

## 13.2 Contributions (claim only what the evidence supports)

- **C1** A threat model and guarantee mapping for exam-paper leaks (setter, custodian, printer/centre insider, network, colluding centres).  
- **C2** An integrated architecture: client-side sealing, k-of-n custodians, signed time gate, per-centre fingerprints with a verifier, signed hash-chained custody log, public Merkle commitment, offline share relay, signed forensic report.  
- **C3** An open prototype and an **adversarial harness** (the Attack Lab) with honest reporting of a partial result.

## 13.3 Evaluation (scripts write `docs/eval-results.json`)

| ID | Experiment | Metric | Method | Built by |
| :---- | :---- | :---- | :---- | :---- |
| **E1** | Attribution vs noise | identification rate; false-accusation rate | 100-question paper, 100 trials; drop or corrupt 0, 10, 20, 30, 40% of observations; vary visible questions (3, 5, 8, 12, 20\) | A, P7 |
| **E2** | Real-photo pipeline | OCR position-extraction accuracy; end-to-end identification | ≥ 20 phone photos (print vs screen, angle, light), collected during rehearsal | both, P10 |
| **E3** | Threshold availability | release success probability | n=5, k=3 with 0 to 3 offline (exact binomial plus simulation) | A, P7 |
| **E4** | Scale | attribution time; fingerprint time | 100, 1,000, 5,000 centres × 3 runs; median of 20 runs | A, P7 |
| **E5** | Collusion | P(top ∈ colluders), P(top ∉ colluders), P(top-2 \= colluders) | c \= 2 to 5; splice halves, per-position random pick, majority; 200 trials each | A, P7 |
| **E6** | Attack Lab | verdict table | Programmatic run of A1 to A8 (E2E step 18\) | A, X4 |
| **E7** | Latency and size | seal time; T0-to-unlock delay; relay payload bytes; QR scan success (from S2) | captured from E2E logs and the spike | both |

## 13.4 Outline (6 to 8 pages)

1. Introduction (verified facts only, cited) 2\. Threat model (assets, adversaries, assumptions, goals, non-goals) 3\. Design (sealing, time gate, fingerprinting, custody log, commitment, offline relay, signed report) 4\. Implementation (stack, formats, repo link) 5\. Evaluation (E1 to E7 with the Attack Lab table) 6\. Limitations (printer insider, collusion, simulated beacon, viewer deterrence, device-key storage) 7\. Related work (checklist below) 8\. Conclusion and future work (Tardos codes, Feldman VSS, drand timelock, history-tree log, hardware keys).

**Related-work checklist (do the survey BEFORE claiming novelty):** secret sharing and verifiable secret sharing; timed-release crypto (time-lock puzzles, trusted agents, threshold-BLS timelock); traitor tracing and collusion-secure fingerprinting (Chor-Fiat-Naor, Boneh-Shaw, Tardos); tamper-evident logging (hash chains, history trees); Merkle commitments; **electronic question-paper delivery and online exam security systems (survey needed; none assumed here)**; document watermarking. Cite only sources you have read; verify every bibliographic detail.

## 13.5 Artifact capture (the Owner asks at every gate)

| Gate | Capture |
| :---- | :---- |
| I2 | Timing log: seal time, release-to-decrypt latency, envelope sizes |
| I3 | First 10 phone photos with outcomes (seed for E2) |
| G8 | Core E2E log; `docs/threat-model.md` draft |
| DG1 | S2 spike evidence in `docs/spikes/` |
| X1 | Relay payload sizes; QR scan trials |
| I4 | `docs/eval-results.json` complete; Attack Lab JSON; architecture figure; screenshots |

## 13.6 `docs/paper/`

```
docs/paper/{outline.md, claims-register.md, figures/, tables/, related-work.md, ethics.md}
```

**Claims register:** every sentence the paper asserts maps to a row (claim, evidence file, section). **Do NOT claim:** trustless, leak-proof, prevents insider access after T0, person-level attribution, production readiness, or any unverified statistic. **Ethics:** synthetic papers only; no real exam content; test photos only; the verifier never targets real individuals. **Reproducibility:** fixed seeds; `npm run eval` regenerates all tables; open-source repo.

---

# PART 14: RISKS, ASSUMPTIONS, UNVERIFIED ITEMS

## 14.1 Unverified assumptions register

| Item | Resolved by |
| :---- | :---- |
| `html5-qrcode` camera and file-scan behaviour | **S2** (mandatory) |
| `tlock-js` API, Vite bundling, chain info, round calculation (T2-1) | **S1** (only if triggered) |
| `vite-plugin-pwa` config and stale-cache behaviour (T2-3) | **S3** (only if triggered) |
| Telegram long-polling and hosting limits (T2-2) | **S4** (only if triggered) |
| `shamir-secret-sharing` exact export names | P1 vector test |
| Antigravity free-tier quotas and `.agent/` rules folder | first hour of use |

## 14.2 Risks

| Risk | Early signal | Mitigation |
| :---- | :---- | :---- |
| **36 hours is tight (the main risk)** | phase over 125%; Time Check says behind | Time Check Protocol (§1.4) every \~60 min; Cut Ladder with hours (§4.5); finish block never cut |
| Backend slips (last hackathon's problem) | Core routes still 501 at G2 | Thin CRUD \+ verify; contracts frozen; one route group per brief; smoke per route |
| Contract drift between agents | `contract-check` fails | Drift Check every 90 min; CCR only |
| **Extension breaks core** | core E2E red | V9 BLOCK; `v1.0-core` tag as fallback demo |
| Producer cut, consumer left behind | broken page calling a 501 route | Re-plan rule: cut both sides together (§1.4 step 4\) |
| QR scanning unreliable | S2 \< 9/10 | Paste-text transport; larger QR; check brightness |
| OCR unreliable on screens | verifier misses | High-contrast Paper Mode, large font, ref tags, QR token mode, paste/manual fallback |
| Antigravity throttled | long waits | Smaller briefs; switch tasks; tell the Owner (Time Check) |
| Expo Wi-Fi | slow API | Hotspot; local fallback; warm Render; self-hosted OCR; radar map has no external tiles |
| Supabase/Render free limits | cold starts, pauses | warm-up ping; reset script |
| Crypto format mismatch (iv/tag, base64) | decrypt fails across browser/Node | Vectors at P1; I2 and E2E; §6.3 exact |
| Offline demo page reloaded | blank page with no network | Keep the tab open; do not reload (§9.7); T2-3 only if built |

---

# PART 15: LIVING DOCUMENTS

## 15.1 `docs/STATUS.md` template (the only cross-chat memory; update at every merge)

```
# STATUS (updated: <date/time> by Person <A|B>)
H used (A/B): <x>/<y> of 36   Time left (last stated, per person): A <t> h, B <t> h @ <H>   Contract version: 3.7
Current phase: <P/X id>   Last gate passed: <G/I/X id>   Tags: v1.0-core <Y/N>
Cuts applied (from §4.5): <list or none>     Tier 2 decision: <none | T2-x GO | NO-GO + reason>

| Phase | State (todo/doing/done) | Owner | Branch | Merged? |
|---|---|---|---|---|
| P0 | ... |

Routes implemented (#): <list>   Still 501: <list>
Pages done: <list>               Pages shell-only: <list>
Open CCRs: <ids>                 Decisions: D-1 ...
Paper artifacts captured: <list> Missing: <list>
Known issues: <list>             Parking Lot: see below
Next 3 tasks: 1) 2) 3)
```

## 15.2 Change Request (CCR)

```
CCR-<n>: <title>   Raised by: <A|B>   Time: <H>
Problem: ...   Proposed change (exact routes/fields): ...   Impact on A/B: ...
Time cost: ...   Approved by A: Y/N   Approved by B: Y/N   -> bump Contract version to 3.<n>
```

Both persons approve; the Owner updates `docs/MASTER_PROMPT.md` and tells both chats to paste the changed section.

## 15.3 Parking Lot (not built; revisit after the expo)

Public leak-report page and cases inbox, OSM tile map, Collusion Lab with Tardos-style codes, passkey (WebAuthn) custodian approval, KaTeX/diagram questions and a moderator role, OpenTimestamps anchoring, zero-width-character text watermark, AI incident copilot, Stress Lab UI (numbers come from eval scripts), Feldman VSS, auditor role, Hindi/Kannada UI, OpenAPI docs and CLI verifier.

---

**END OF MASTER PROMPT v3.7.** Owner Agent: acknowledge by replying only with: *"Master prompt v3.7 loaded (36-hour plan). Tell me: 'I'm going to be working as Person A' or 'Person B'."*
