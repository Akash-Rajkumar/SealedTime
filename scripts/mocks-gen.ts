import { execFileSync } from 'node:child_process';
import fs from 'node:fs';
import { createRequire } from 'node:module';
import path from 'node:path';
import { z } from 'zod';
import routesContract from '../packages/contracts/routes.json' with { type: 'json' };
import * as schemas from '../packages/contracts/src/schemas.js';

const MOCKS_DIR = path.resolve('apps/web/src/mocks');
const PUBLIC_DIR = path.resolve('apps/web/public');
const require = createRequire(import.meta.url);

interface RouteSchemaPair {
  req?: z.ZodTypeAny;
  reqName?: string;
  res?: z.ZodTypeAny;
}

const ROUTE_SCHEMAS: Record<number, RouteSchemaPair> = {
  1: { res: schemas.healthResponseSchema },
  2: { res: schemas.systemKeysResponseSchema },
  3: { req: schemas.enrollRequestSchema, reqName: 'enrollRequestSchema', res: schemas.profileSchema },
  4: { res: schemas.profileSchema },
  5: { res: z.array(schemas.profileSchema) },
  6: { req: schemas.createExamRequestSchema, reqName: 'createExamRequestSchema', res: schemas.examSchema },
  7: { res: z.array(schemas.examSchema) },
  8: { res: schemas.examDetailSchema },
  9: { res: schemas.examSchema },
  10: { req: schemas.submitSectionRequestSchema, reqName: 'submitSectionRequestSchema', res: schemas.submissionIdResponseSchema },
  11: { res: z.array(schemas.submissionSchema) },
  12: { req: schemas.sealRequestSchema, reqName: 'sealRequestSchema', res: schemas.examSchema },
  13: { res: schemas.ciphertextResponseSchema },
  14: { res: schemas.myShareResponseSchema },
  15: { res: schemas.claimShareResponseSchema },
  16: { res: schemas.beaconMessageSchema },
  17: { req: schemas.fallbackApprovalRequestSchema, reqName: 'fallbackApprovalRequestSchema', res: schemas.fallbackApprovalsResponseSchema },
  18: { req: schemas.releaseRequestSchema, reqName: 'releaseRequestSchema', res: schemas.releaseCountResponseSchema },
  19: { res: schemas.releasesMineResponseSchema },
  20: { res: schemas.releaseStatusSchema },
  21: { res: schemas.createRunResponseSchema },
  22: { res: z.array(schemas.runSchema) },
  23: { res: schemas.custodyListResponseSchema },
  24: { req: schemas.custodyAppendRequestSchema, reqName: 'custodyAppendRequestSchema', res: schemas.custodyEntrySchema },
  25: { res: schemas.custodyVerifyResponseSchema },
  26: { req: schemas.handoffCreateRequestSchema, reqName: 'handoffCreateRequestSchema', res: schemas.handoffCreateResponseSchema },
  27: { res: schemas.handoffSchema },
  28: { req: schemas.handoffAcceptRequestSchema, reqName: 'handoffAcceptRequestSchema', res: schemas.handoffAcceptResponseSchema },
  29: { req: schemas.attributeRequestSchema, reqName: 'attributeRequestSchema', res: schemas.attributionResultSchema },
  30: { req: schemas.closeExamRequestSchema, reqName: 'closeExamRequestSchema', res: schemas.examSchema },
  31: { res: schemas.commitmentSchema },
  32: { res: schemas.paperSchema },
  33: { req: schemas.checkQuestionRequestSchema, reqName: 'checkQuestionRequestSchema', res: schemas.checkQuestionResultSchema },
  // Route #34 (POST /demo/exams/:id/tamper) is UNRESOLVED SPEC in docs/MASTER_PROMPT.md §8.1.
  34: {},
  35: { res: schemas.demoRestoreResponseSchema },
  36: { req: schemas.demoSetReleaseInRequestSchema, reqName: 'demoSetReleaseInRequestSchema', res: schemas.examSchema },
  37: { res: schemas.missionDataSchema },
  38: { res: schemas.offlineKitSchema },
  39: { req: schemas.confirmRunsRequestSchema, reqName: 'confirmRunsRequestSchema', res: schemas.confirmRunsResponseSchema },
  40: { req: schemas.attributeTokenRequestSchema, reqName: 'attributeTokenRequestSchema', res: schemas.tokenAttributionSchema },
  41: { res: schemas.copyStatusSchema },
  42: { res: schemas.telegramLinkSchema },
  43: { res: schemas.telegramUnlinkResponseSchema },
  44: { res: schemas.alertTestResponseSchema },
};

function mockFromZod(schema: z.ZodTypeAny, fieldHint = ''): unknown {
  if (schema instanceof z.ZodOptional || schema instanceof z.ZodNullable || schema instanceof z.ZodDefault) {
    return mockFromZod(schema.unwrap(), fieldHint);
  }
  if (schema instanceof z.ZodLiteral) {
    return schema.value;
  }
  if (schema instanceof z.ZodEnum) {
    return schema.options[0];
  }
  if (schema instanceof z.ZodBoolean) {
    return true;
  }
  if (schema instanceof z.ZodNumber) {
    const checks = (schema._def as { checks?: Array<{ kind: string; value?: number }> }).checks ?? [];
    let val = 1;
    for (const c of checks) {
      if (c.kind === 'min' && typeof c.value === 'number' && val < c.value) {
        val = Math.ceil(c.value);
      }
      if (c.kind === 'max' && typeof c.value === 'number' && val > c.value) {
        val = Math.floor(c.value);
      }
    }
    return val;
  }
  if (schema instanceof z.ZodString) {
    const checks = (schema._def as { checks?: Array<{ kind: string; regex?: RegExp }> }).checks ?? [];
    if (checks.some((c) => c.kind === 'uuid')) {
      return '00000000-0000-4000-8000-000000000001';
    }
    if (checks.some((c) => c.kind === 'regex' && c.regex?.test('a1b2c3d4'))) {
      return 'a1b2c3d4e5f60718293a4b5c6d7e8f90';
    }
    const hint = fieldHint.toLowerCase();
    if (hint.includes('time') || hint.endsWith('_at') || hint.includes('ts')) {
      return '2026-12-20T00:00:00.000Z';
    }
    return `sample-${fieldHint || 'value'}`;
  }
  if (schema instanceof z.ZodArray) {
    const def = schema._def as { minLength?: { value: number } | null; exactLength?: { value: number } | null };
    const count = def.exactLength?.value ?? def.minLength?.value ?? 1;
    return Array.from({ length: Math.max(1, count) }, () => mockFromZod(schema.element, fieldHint));
  }
  if (schema instanceof z.ZodObject) {
    const out: Record<string, unknown> = {};
    for (const [key, child] of Object.entries(schema.shape as Record<string, z.ZodTypeAny>)) {
      out[key] = mockFromZod(child, key);
    }
    return out;
  }
  if (schema instanceof z.ZodRecord) {
    return { sample: mockFromZod(schema.valueSchema, fieldHint) };
  }
  if (schema instanceof z.ZodTuple) {
    return (schema.items as z.ZodTypeAny[]).map((item, idx) => mockFromZod(item, `${fieldHint}_${idx}`));
  }
  if (schema instanceof z.ZodUnion) {
    return mockFromZod((schema.options as z.ZodTypeAny[])[0], fieldHint);
  }
  return {};
}

function main() {
  fs.mkdirSync(MOCKS_DIR, { recursive: true });

  const responseFixtures: Record<number, unknown> = {};
  const requestFixtures: Record<number, unknown> = {};

  for (const route of routesContract) {
    const pair = ROUTE_SCHEMAS[route.num];
    if (!pair) {
      throw new Error(`Missing schema mapping for route #${route.num}`);
    }
    if (pair.res) {
      const sampleRes = mockFromZod(pair.res);
      responseFixtures[route.num] = pair.res.parse(sampleRes);
    }
    if (pair.req) {
      const sampleReq = mockFromZod(pair.req);
      requestFixtures[route.num] = pair.req.parse(sampleReq);
    }
  }

  const fixturesCode = `// Auto-generated by scripts/mocks-gen.ts from packages/contracts Zod schemas (gitignored)
export const requestFixtures: Record<number, unknown> = ${JSON.stringify(requestFixtures, null, 2)};

export const responseFixtures: Record<number, unknown> = ${JSON.stringify(responseFixtures, null, 2)};
`;

  const handlerLines = routesContract.map((r) => {
    const method = r.method.toLowerCase();
    const mswPath = `*/api/v1${r.path}`;
    const pair = ROUTE_SCHEMAS[r.num];

    if (r.num === 34) {
      return `  // Route #${r.num}: UNRESOLVED SPEC (§8.1 route #34 truncated in docs/MASTER_PROMPT.md)
  http.${method}('${mswPath}', () =>
    HttpResponse.json(
      { ok: false, error: { code: 'NOT_IMPLEMENTED', message: 'Unresolved spec for route #34' } },
      { status: 501 }
    )
  ),`;
    }

    if (pair.reqName) {
      return `  http.${method}('${mswPath}', async ({ request }) => {
    const body = await request.json().catch(() => null);
    const parsed = schemas.${pair.reqName}.safeParse(body);
    if (!parsed.success) {
      return HttpResponse.json(
        { ok: false, error: { code: 'VALIDATION', message: 'Validation failed', details: parsed.error.flatten() } },
        { status: 422 }
      );
    }
    return HttpResponse.json({ ok: true, data: responseFixtures[${r.num}] });
  }),`;
    }

    return `  http.${method}('${mswPath}', () => HttpResponse.json({ ok: true, data: responseFixtures[${r.num}] })),`;
  });

  const handlersCode = `// Auto-generated by scripts/mocks-gen.ts from packages/contracts Zod schemas (gitignored)
import { http, HttpResponse } from 'msw';
import * as schemas from '@sealedtime/contracts';
import { responseFixtures } from './fixtures';

export const handlers = [
${handlerLines.join('\n')}
];
`;

  const browserCode = `// Auto-generated by scripts/mocks-gen.ts (gitignored)
import { setupWorker } from 'msw/browser';
import { handlers } from './handlers';

export const worker = setupWorker(...handlers);
await worker.start({ onUnhandledRequest: 'bypass' });
`;

  fs.mkdirSync(PUBLIC_DIR, { recursive: true });
  const mswPkgPath = require.resolve('msw/package.json');
  const mswPkg = JSON.parse(fs.readFileSync(mswPkgPath, 'utf8')) as { bin?: string | Record<string, string> };
  const binRel = typeof mswPkg.bin === 'string' ? mswPkg.bin : mswPkg.bin?.msw;
  if (!binRel) {
    throw new Error('Could not locate msw CLI binary in msw/package.json');
  }
  const mswCliPath = path.resolve(path.dirname(mswPkgPath), binRel);
  execFileSync(process.execPath, [mswCliPath, 'init', PUBLIC_DIR, '--no-save'], { stdio: 'inherit' });

  fs.writeFileSync(path.join(MOCKS_DIR, 'fixtures.ts'), fixturesCode, 'utf8');
  fs.writeFileSync(path.join(MOCKS_DIR, 'handlers.ts'), handlersCode, 'utf8');
  fs.writeFileSync(path.join(MOCKS_DIR, 'browser.ts'), browserCode, 'utf8');
  console.log(
    `mocks-gen: wrote fixtures.ts, handlers.ts, browser.ts to ${MOCKS_DIR} and mockServiceWorker.js to ${PUBLIC_DIR}`
  );
}

main();
