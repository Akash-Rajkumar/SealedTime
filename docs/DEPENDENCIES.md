# Pinned Dependencies

All dependencies follow `docs/MASTER_PROMPT.md` §5.1 and are pinned to exact versions (no `^` or `~` ranges). Unverified packages (`tlock-js`, `vite-plugin-pwa`) are not installed until their respective Tier 2 spikes pass.

## Root (`package.json`)
- `@typescript-eslint/eslint-plugin`: `8.76.0`
- `@typescript-eslint/parser`: `8.76.0`
- `concurrently`: `9.2.5`
- `eslint`: `9.39.5`
- `tsx`: `4.23.16`
- `typescript`: `5.9.3`

## `@sealedtime/api` (`apps/api/package.json`)
- `@supabase/supabase-js`: `2.109.0`
- `cors`: `2.8.6`
- `express`: `4.22.3`
- `express-rate-limit`: `7.5.1`
- `helmet`: `8.3.1`
- `pino`: `9.14.0`
- `tweetnacl`: `1.0.3`
- `zod`: `3.25.76`
- `@types/cors`: `2.8.19` (dev)
- `@types/express`: `4.17.25` (dev; Express 4-compatible)
- `@types/node`: `20.19.43` (dev)
- `@types/supertest`: `6.0.3` (dev)
- `supertest`: `7.3.2` (dev)
- `tsx`: `4.23.16` (dev)
- `typescript`: `5.9.3` (dev)
- `vitest`: `2.1.9` (dev)

## `@sealedtime/web` (`apps/web/package.json`)
- `@tanstack/react-query`: `5.108.9`
- `clsx`: `2.1.1`
- `framer-motion`: `11.18.2`
- `lucide-react`: `0.468.0`
- `react`: `18.3.1`
- `react-dom`: `18.3.1`
- `react-router-dom`: `6.30.6`
- `sonner`: `1.7.4`
- `tailwind-merge`: `2.6.2`
- `zustand`: `5.1.0`
- `@types/react`: `18.3.33` (dev)
- `@types/react-dom`: `18.3.7` (dev)
- `@vitejs/plugin-react`: `4.7.0` (dev)
- `autoprefixer`: `10.7.1` (dev)
- `msw`: `2.15.0` (dev)
- `postcss`: `8.5.35` (dev)
- `tailwindcss`: `3.4.19` (dev)
- `typescript`: `5.9.3` (dev)
- `vite`: `6.4.6` (dev)

## `@sealedtime/contracts` (`packages/contracts/package.json`)
- `zod`: `3.25.76`
- `typescript`: `5.9.3` (dev)

## `@sealedtime/crypto` (`packages/crypto/package.json`)
- `shamir-secret-sharing`: `0.0.4`
- `tweetnacl`: `1.0.3`
- `tweetnacl-util`: `0.15.1`
- `@types/node`: `20.19.43` (dev)
- `typescript`: `5.9.3` (dev)
- `vitest`: `2.1.9` (dev)
