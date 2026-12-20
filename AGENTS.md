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
