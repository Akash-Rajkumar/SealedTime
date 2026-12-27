import { describe, expect, it, vi } from 'vitest';
import request from 'supertest';
import nacl from 'tweetnacl';
import type { SupabaseClient } from '@supabase/supabase-js';
import type {
  Commitment,
  CopyStatus,
  CustodyEntry,
  Exam,
  Handoff,
  Paper,
  Profile,
  Role,
  Run,
  Submission,
} from '@sealedtime/contracts';
import {
  commitmentSchema,
  copyStatusSchema,
  custodyListResponseSchema,
  demoRestoreResponseSchema,
  demoTamperResponseSchema,
  examDetailSchema,
  examSchema,
  handoffSchema,
  paperSchema,
  profileSchema,
  releaseStatusSchema,
  runSchema,
  submissionSchema,
} from '@sealedtime/contracts';
import routesContract from '../../../packages/contracts/routes.json' with { type: 'json' };
import { createApp, listRegisteredRoutes } from '../src/app.js';
import { AppError } from '../src/middleware/error.js';
import { getSystemPublicKeys } from '../src/lib/keys.js';
import { logger } from '../src/lib/logger.js';
import {
  createSupabaseAuthAdapter,
  createSupabaseExamAdapter,
  mapProfileRow,
  type ApiAuthAdapter,
  type ApiExamAdapter,
  type CreateProfileInput,
  type ExamCiphertextResponse,
  type ExamCustodyResponse,
  type ExamDetailRecords,
  type ExamReleaseStatusRecords,
  type MyReleasesResponse,
  type MyShareResponse,
} from '../src/lib/supabase.js';

const sampleProfile: Profile = {
  id: '00000000-0000-4000-8000-000000000001',
  role: 'authority',
  display_name: 'Exam Authority',
  sign_pub: 'c2lnbl9wdWI=',
  box_pub: 'Ym94X3B1Yg==',
  centre_code: null,
  city: null,
  lat: null,
  lng: null,
  telegram_linked: false,
};

function makeAuthAdapter(initialProfiles: Record<string, Profile> = {}): ApiAuthAdapter {
  const profiles: Record<string, Profile> = { ...initialProfiles };
  const tokenUsers: Record<string, string> = {
    'valid-enrolled': sampleProfile.id,
    'valid-unenrolled': '00000000-0000-4000-8000-000000000099',
    'valid-unenrolled-2': '00000000-0000-4000-8000-000000000098',
    'valid-setter': '00000000-0000-4000-8000-000000000002',
    'valid-custodian-1': '00000000-0000-4000-8000-000000000003',
    'valid-custodian-2': '00000000-0000-4000-8000-000000000004',
    'valid-centre': '00000000-0000-4000-8000-000000000005',
    'valid-outsider': '00000000-0000-4000-8000-000000000006',
    'valid-other-authority': '00000000-0000-4000-8000-000000000007',
  };

  return {
    async getUserIdFromToken(token: string): Promise<string | null> {
      return tokenUsers[token] ?? null;
    },
    async getProfileById(userId: string): Promise<Profile | null> {
      return profiles[userId] ?? null;
    },
    async listProfiles(role?: Role): Promise<Profile[]> {
      const all = Object.values(profiles);
      return role ? all.filter((p) => p.role === role) : all;
    },
    async createProfile(input: CreateProfileInput): Promise<Profile> {
      if (profiles[input.id]) {
        throw new AppError('CONFLICT', 'User profile is already enrolled');
      }
      if (
        input.centre_code &&
        Object.values(profiles).some((p) => p.centre_code === input.centre_code)
      ) {
        throw new AppError('CONFLICT', 'Centre code is already in use');
      }
      const created: Profile = {
        id: input.id,
        role: input.role,
        display_name: input.display_name,
        sign_pub: input.sign_pub,
        box_pub: input.box_pub,
        centre_code: input.centre_code,
        city: input.city,
        lat: input.lat,
        lng: input.lng,
        telegram_linked: false,
      };
      profiles[input.id] = created;
      return created;
    },
  };
}

describe('API P1 foundations & route contract', () => {
  const beaconKp = nacl.sign.keyPair();
  const logKp = nacl.sign.keyPair();
  const beaconSecretB64 = Buffer.from(beaconKp.secretKey).toString('base64');
  const logSecretB64 = Buffer.from(logKp.secretKey).toString('base64');
  const testInviteCode = 'test-authority-invite';

  const app = createApp({
    authAdapter: makeAuthAdapter({ [sampleProfile.id]: sampleProfile }),
    getSystemKeys: () => getSystemPublicKeys(beaconSecretB64, logSecretB64),
    authorityInviteCode: testInviteCode,
  });

  it('registers the exact 44 routes from packages/contracts/routes.json', () => {
    const registered = listRegisteredRoutes(app);
    const expected = routesContract.map((r) => ({ method: r.method, path: r.path }));
    expect(registered).toEqual(expected);
  });

  it('GET /api/v1/health returns 200 ok envelope', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body.ok).toBe(true);
    expect(res.body.data.status).toBe('ok');
    expect(typeof res.body.data.time).toBe('string');
  });

  it('GET /api/v1/system/keys returns beacon_pub and log_pub in standard envelope', async () => {
    const res = await request(app).get('/api/v1/system/keys');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      ok: true,
      data: {
        beacon_pub: Buffer.from(beaconKp.publicKey).toString('base64'),
        log_pub: Buffer.from(logKp.publicKey).toString('base64'),
      },
    });
  });

  it('GET /api/v1/system/keys returns 500 INTERNAL when signing keys are not configured', async () => {
    const unconfiguredApp = createApp({
      authAdapter: makeAuthAdapter(),
      getSystemKeys: () => getSystemPublicKeys('', ''),
    });
    const res = await request(unconfiguredApp).get('/api/v1/system/keys');
    expect(res.status).toBe(500);
    expect(res.body.ok).toBe(false);
    expect(res.body.error.code).toBe('INTERNAL');
  });

  it('GET /api/v1/me returns 401 UNAUTHENTICATED without or with invalid token', async () => {
    const missing = await request(app).get('/api/v1/me');
    expect(missing.status).toBe(401);
    expect(missing.body.ok).toBe(false);
    expect(missing.body.error.code).toBe('UNAUTHENTICATED');

    const invalid = await request(app).get('/api/v1/me').set('Authorization', 'Bearer bad-token');
    expect(invalid.status).toBe(401);
    expect(invalid.body.ok).toBe(false);
    expect(invalid.body.error.code).toBe('UNAUTHENTICATED');
  });

  it('GET /api/v1/me returns 403 FORBIDDEN when authenticated user has no profile', async () => {
    const res = await request(app).get('/api/v1/me').set('Authorization', 'Bearer valid-unenrolled');
    expect(res.status).toBe(403);
    expect(res.body.ok).toBe(false);
    expect(res.body.error.code).toBe('FORBIDDEN');
  });

  it('GET /api/v1/me returns 200 with enrolled Profile', async () => {
    const res = await request(app).get('/api/v1/me').set('Authorization', 'Bearer valid-enrolled');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({
      ok: true,
      data: sampleProfile,
    });
  });

  it('mapProfileRow derives telegram_linked from telegram_chat_id', () => {
    const unlinked = mapProfileRow({
      id: sampleProfile.id,
      role: 'centre',
      display_name: 'Centre A',
      sign_pub: sampleProfile.sign_pub,
      box_pub: sampleProfile.box_pub,
      centre_code: 'CTR-01',
      city: 'Bengaluru',
      lat: 12.97,
      lng: 77.59,
      telegram_chat_id: null,
    });
    expect(unlinked.telegram_linked).toBe(false);

    const linked = mapProfileRow({
      ...unlinked,
      telegram_chat_id: 123456789,
    });
    expect(linked.telegram_linked).toBe(true);
  });

  it('unimplemented routes return 501 NOT_IMPLEMENTED in standard envelope', async () => {
    const res = await request(app).post('/api/v1/exams').send({});
    expect(res.status).toBe(501);
    expect(res.body).toEqual({
      ok: false,
      error: {
        code: 'NOT_IMPLEMENTED',
        message: 'This endpoint is not implemented yet.',
      },
    });
  });

  describe('GET /api/v1/participants (Route #5)', () => {
    const setterProfile: Profile = {
      id: '00000000-0000-4000-8000-000000000012',
      role: 'setter',
      display_name: 'Setter One',
      sign_pub: 'c2lnbl9zZXR0ZXI=',
      box_pub: 'Ym94X3NldHRlcg==',
      centre_code: null,
      city: null,
      lat: null,
      lng: null,
      telegram_linked: false,
    };
    const centreProfile: Profile = {
      id: '00000000-0000-4000-8000-000000000015',
      role: 'centre',
      display_name: 'Centre West',
      sign_pub: 'c2lnbl9jdHI=',
      box_pub: 'Ym94X2N0cg==',
      centre_code: 'CTR-W1',
      city: 'Pune',
      lat: 18.5204,
      lng: 73.8567,
      telegram_linked: true,
    };

    const rosterApp = createApp({
      authAdapter: makeAuthAdapter({
        [sampleProfile.id]: sampleProfile,
        [setterProfile.id]: setterProfile,
        [centreProfile.id]: centreProfile,
      }),
    });

    it('returns 401 UNAUTHENTICATED without token and 403 FORBIDDEN when user has no profile', async () => {
      const unauth = await request(rosterApp).get('/api/v1/participants');
      expect(unauth.status).toBe(401);
      expect(unauth.body.error.code).toBe('UNAUTHENTICATED');

      const unenrolled = await request(rosterApp)
        .get('/api/v1/participants')
        .set('Authorization', 'Bearer valid-unenrolled');
      expect(unenrolled.status).toBe(403);
      expect(unenrolled.body.error.code).toBe('FORBIDDEN');
    });

    it('returns all enrolled profiles or filters by role in Profile[] shape', async () => {
      const allRes = await request(rosterApp)
        .get('/api/v1/participants')
        .set('Authorization', 'Bearer valid-enrolled');
      expect(allRes.status).toBe(200);
      expect(allRes.body.ok).toBe(true);
      expect(allRes.body.data).toEqual([sampleProfile, setterProfile, centreProfile]);
      for (const item of allRes.body.data) {
        expect(profileSchema.safeParse(item).success).toBe(true);
        expect(item).not.toHaveProperty('telegram_chat_id');
      }

      const setterRes = await request(rosterApp)
        .get('/api/v1/participants?role=setter')
        .set('Authorization', 'Bearer valid-enrolled');
      expect(setterRes.status).toBe(200);
      expect(setterRes.body.data).toEqual([setterProfile]);

      const custodianRes = await request(rosterApp)
        .get('/api/v1/participants?role=custodian')
        .set('Authorization', 'Bearer valid-enrolled');
      expect(custodianRes.status).toBe(200);
      expect(custodianRes.body.data).toEqual([]);
    });

    it('returns 422 VALIDATION when role query parameter is invalid', async () => {
      const badRole = await request(rosterApp)
        .get('/api/v1/participants?role=admin')
        .set('Authorization', 'Bearer valid-enrolled');
      expect(badRole.status).toBe(422);
      expect(badRole.body.error.code).toBe('VALIDATION');

      const emptyRole = await request(rosterApp)
        .get('/api/v1/participants?role=')
        .set('Authorization', 'Bearer valid-enrolled');
      expect(emptyRole.status).toBe(422);
      expect(emptyRole.body.error.code).toBe('VALIDATION');
    });

    it('returns 500 INTERNAL in standard envelope when database query fails', async () => {
      const mockClient = {
        auth: {
          async getUser() {
            return { data: { user: { id: sampleProfile.id } }, error: null };
          },
        },
        from() {
          let isSingle = false;
          const builder = {
            select() {
              return builder;
            },
            eq() {
              return builder;
            },
            maybeSingle() {
              isSingle = true;
              return Promise.resolve({
                data: {
                  ...sampleProfile,
                  telegram_chat_id: null,
                },
                error: null,
              });
            },
            then(
              onFulfilled: (value: { data: unknown; error: unknown }) => unknown,
              onRejected?: (reason: unknown) => unknown
            ) {
              const result = isSingle
                ? { data: null, error: null }
                : { data: null, error: { message: 'db error' } };
              return Promise.resolve(result).then(onFulfilled, onRejected);
            },
          };
          return builder;
        },
      } as unknown as SupabaseClient;

      const dbErrApp = createApp({
        authAdapter: createSupabaseAuthAdapter(mockClient),
      });

      const res = await request(dbErrApp)
        .get('/api/v1/participants?role=centre')
        .set('Authorization', 'Bearer any-token');
      expect(res.status).toBe(500);
      expect(res.body).toEqual({
        ok: false,
        error: {
          code: 'INTERNAL',
          message: 'Failed to load participants',
        },
      });
    });
  });

  describe('POST /api/v1/enroll (Route #3)', () => {
    const baseKeys = {
      sign_pub: 'c2lnbl9wdWI=',
      box_pub: 'Ym94X3B1Yg==',
    };

    it('returns 401 UNAUTHENTICATED when bearer token is missing or invalid', async () => {
      const res = await request(app).post('/api/v1/enroll').send({
        role: 'setter',
        display_name: 'Setter One',
        ...baseKeys,
      });
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHENTICATED');
    });

    it('enrolls authority with valid invite code and omits centre fields', async () => {
      const localApp = createApp({
        authAdapter: makeAuthAdapter(),
        authorityInviteCode: testInviteCode,
      });
      const res = await request(localApp)
        .post('/api/v1/enroll')
        .set('Authorization', 'Bearer valid-unenrolled')
        .send({
          role: 'authority',
          display_name: 'Chief Authority',
          invite_code: testInviteCode,
          ...baseKeys,
        });

      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        ok: true,
        data: {
          id: '00000000-0000-4000-8000-000000000099',
          role: 'authority',
          display_name: 'Chief Authority',
          ...baseKeys,
          centre_code: null,
          city: null,
          lat: null,
          lng: null,
          telegram_linked: false,
        },
      });
    });

    it('returns 403 FORBIDDEN for authority enrollment with invalid or missing invite code', async () => {
      const localApp = createApp({
        authAdapter: makeAuthAdapter(),
        authorityInviteCode: testInviteCode,
      });
      const wrong = await request(localApp)
        .post('/api/v1/enroll')
        .set('Authorization', 'Bearer valid-unenrolled')
        .send({
          role: 'authority',
          display_name: 'Chief Authority',
          invite_code: 'wrong-code',
          ...baseKeys,
        });

      expect(wrong.status).toBe(403);
      expect(wrong.body.error.code).toBe('FORBIDDEN');
      expect(wrong.text).not.toContain(testInviteCode);
      expect(wrong.text).not.toContain('wrong-code');

      const missing = await request(localApp)
        .post('/api/v1/enroll')
        .set('Authorization', 'Bearer valid-unenrolled')
        .send({
          role: 'authority',
          display_name: 'Chief Authority',
          ...baseKeys,
        });

      expect(missing.status).toBe(403);
      expect(missing.body.error.code).toBe('FORBIDDEN');
      expect(missing.text).not.toContain(testInviteCode);
    });

    it('returns 500 INTERNAL when server authority invite code is missing or empty', async () => {
      const unconfiguredApp = createApp({
        authAdapter: makeAuthAdapter(),
      });
      const unsetDefault = await request(unconfiguredApp)
        .post('/api/v1/enroll')
        .set('Authorization', 'Bearer valid-unenrolled')
        .send({
          role: 'authority',
          display_name: 'Chief Authority',
          invite_code: 'change-me',
          ...baseKeys,
        });

      expect(unsetDefault.status).toBe(500);
      expect(unsetDefault.body).toEqual({
        ok: false,
        error: {
          code: 'INTERNAL',
          message: 'Authority invite code is not configured',
        },
      });
      expect(unsetDefault.text).not.toContain('change-me');

      const localApp = createApp({
        authAdapter: makeAuthAdapter(),
        authorityInviteCode: '',
      });
      const omitted = await request(localApp)
        .post('/api/v1/enroll')
        .set('Authorization', 'Bearer valid-unenrolled')
        .send({
          role: 'authority',
          display_name: 'Chief Authority',
          ...baseKeys,
        });

      expect(omitted.status).toBe(500);
      expect(omitted.body).toEqual({
        ok: false,
        error: {
          code: 'INTERNAL',
          message: 'Authority invite code is not configured',
        },
      });

      const emptyReq = await request(localApp)
        .post('/api/v1/enroll')
        .set('Authorization', 'Bearer valid-unenrolled')
        .send({
          role: 'authority',
          display_name: 'Chief Authority',
          invite_code: '',
          ...baseKeys,
        });

      expect(emptyReq.status).toBe(500);
      expect(emptyReq.body.error.code).toBe('INTERNAL');

      const whitespaceApp = createApp({
        authAdapter: makeAuthAdapter(),
        authorityInviteCode: '   ',
      });
      const whitespaceRes = await request(whitespaceApp)
        .post('/api/v1/enroll')
        .set('Authorization', 'Bearer valid-unenrolled')
        .send({
          role: 'authority',
          display_name: 'Chief Authority',
          invite_code: '   ',
          ...baseKeys,
        });

      expect(whitespaceRes.status).toBe(500);
      expect(whitespaceRes.body.error.code).toBe('INTERNAL');
    });

    it('enrolls centre with unique centre_code, optional city, and optional paired coordinates', async () => {
      const localApp = createApp({
        authAdapter: makeAuthAdapter(),
      });
      const withoutCity = await request(localApp)
        .post('/api/v1/enroll')
        .set('Authorization', 'Bearer valid-unenrolled')
        .send({
          role: 'centre',
          display_name: 'Centre North',
          centre_code: 'CTR-N1',
          ...baseKeys,
        });
      expect(withoutCity.status).toBe(200);
      expect(withoutCity.body.data.city).toBeNull();
      expect(withoutCity.body.data.lat).toBeNull();
      expect(withoutCity.body.data.lng).toBeNull();

      const withCoords = await request(localApp)
        .post('/api/v1/enroll')
        .set('Authorization', 'Bearer valid-unenrolled-2')
        .send({
          role: 'centre',
          display_name: 'Centre South',
          centre_code: 'CTR-S1',
          city: 'Chennai',
          lat: 13.0827,
          lng: 80.2707,
          ...baseKeys,
        });
      expect(withCoords.status).toBe(200);
      expect(withCoords.body.data.city).toBe('Chennai');
      expect(withCoords.body.data.lat).toBe(13.0827);
      expect(withCoords.body.data.lng).toBe(80.2707);
    });

    it('validates centre_code, paired lat/lng, and coordinate ranges for centres', async () => {
      const localApp = createApp({ authAdapter: makeAuthAdapter() });

      const missingCode = await request(localApp)
        .post('/api/v1/enroll')
        .set('Authorization', 'Bearer valid-unenrolled')
        .send({
          role: 'centre',
          display_name: 'Centre Missing Code',
          ...baseKeys,
        });
      expect(missingCode.status).toBe(422);
      expect(missingCode.body.error.code).toBe('VALIDATION');

      const unpairedLat = await request(localApp)
        .post('/api/v1/enroll')
        .set('Authorization', 'Bearer valid-unenrolled')
        .send({
          role: 'centre',
          display_name: 'Centre Half Coords',
          centre_code: 'CTR-H1',
          lat: 12.97,
          ...baseKeys,
        });
      expect(unpairedLat.status).toBe(422);
      expect(unpairedLat.body.error.code).toBe('VALIDATION');

      const outOfRange = await request(localApp)
        .post('/api/v1/enroll')
        .set('Authorization', 'Bearer valid-unenrolled')
        .send({
          role: 'centre',
          display_name: 'Centre Bad Range',
          centre_code: 'CTR-R1',
          lat: 91,
          lng: 77.59,
          ...baseKeys,
        });
      expect(outOfRange.status).toBe(422);
      expect(outOfRange.body.error.code).toBe('VALIDATION');
    });

    it('rejects centre-specific fields on non-centre enrollments', async () => {
      const localApp = createApp({
        authAdapter: makeAuthAdapter(),
        authorityInviteCode: testInviteCode,
      });
      const res = await request(localApp)
        .post('/api/v1/enroll')
        .set('Authorization', 'Bearer valid-unenrolled')
        .send({
          role: 'setter',
          display_name: 'Setter One',
          city: 'Pune',
          ...baseKeys,
        });
      expect(res.status).toBe(422);
      expect(res.body.error.code).toBe('VALIDATION');
    });

    it('returns 409 CONFLICT for duplicate user profile or duplicate centre_code', async () => {
      const localApp = createApp({
        authAdapter: makeAuthAdapter({ [sampleProfile.id]: sampleProfile }),
      });

      const dupUser = await request(localApp)
        .post('/api/v1/enroll')
        .set('Authorization', 'Bearer valid-enrolled')
        .send({
          role: 'setter',
          display_name: 'Duplicate User',
          ...baseKeys,
        });
      expect(dupUser.status).toBe(409);
      expect(dupUser.body.error.code).toBe('CONFLICT');

      const firstCentre = await request(localApp)
        .post('/api/v1/enroll')
        .set('Authorization', 'Bearer valid-unenrolled')
        .send({
          role: 'centre',
          display_name: 'Centre One',
          centre_code: 'CTR-DUP',
          ...baseKeys,
        });
      expect(firstCentre.status).toBe(200);

      const dupCentre = await request(localApp)
        .post('/api/v1/enroll')
        .set('Authorization', 'Bearer valid-unenrolled-2')
        .send({
          role: 'centre',
          display_name: 'Centre Two',
          centre_code: 'CTR-DUP',
          ...baseKeys,
        });
      expect(dupCentre.status).toBe(409);
      expect(dupCentre.body.error.code).toBe('CONFLICT');
    });
  });

  describe('GET /api/v1/exams/:id (Route #8)', () => {
    const examId = '11111111-1111-4111-8111-111111111111';
    const missingExamId = '22222222-2222-4222-8222-222222222222';
    const setterProfile: Profile = {
      id: '00000000-0000-4000-8000-000000000002',
      role: 'setter',
      display_name: 'Setter Alpha',
      sign_pub: 'c2lnbl9zZXR0ZXI=',
      box_pub: 'Ym94X3NldHRlcg==',
      centre_code: null,
      city: null,
      lat: null,
      lng: null,
      telegram_linked: false,
    };
    const custodian1: Profile = {
      id: '00000000-0000-4000-8000-000000000003',
      role: 'custodian',
      display_name: 'Custodian One',
      sign_pub: 'c2lnbl9jMQ==',
      box_pub: 'Ym94X2Mx',
      centre_code: null,
      city: null,
      lat: null,
      lng: null,
      telegram_linked: true,
    };
    const custodian2: Profile = {
      id: '00000000-0000-4000-8000-000000000004',
      role: 'custodian',
      display_name: 'Custodian Two',
      sign_pub: 'c2lnbl9jMg==',
      box_pub: 'Ym94X2My',
      centre_code: null,
      city: null,
      lat: null,
      lng: null,
      telegram_linked: false,
    };
    const centreProfile: Profile = {
      id: '00000000-0000-4000-8000-000000000005',
      role: 'centre',
      display_name: 'Centre East',
      sign_pub: 'c2lnbl9jdHI=',
      box_pub: 'Ym94X2N0cg==',
      centre_code: 'CTR-E1',
      city: 'Kolkata',
      lat: 22.5726,
      lng: 88.3639,
      telegram_linked: false,
    };
    const outsiderProfile: Profile = {
      id: '00000000-0000-4000-8000-000000000006',
      role: 'setter',
      display_name: 'Outsider',
      sign_pub: 'c2lnbl9vdXQ=',
      box_pub: 'Ym94X291dA==',
      centre_code: null,
      city: null,
      lat: null,
      lng: null,
      telegram_linked: false,
    };

    const enrolledProfiles: Record<string, Profile> = {
      [sampleProfile.id]: sampleProfile,
      [setterProfile.id]: setterProfile,
      [custodian1.id]: custodian1,
      [custodian2.id]: custodian2,
      [centreProfile.id]: centreProfile,
      [outsiderProfile.id]: outsiderProfile,
    };

    const baseExam: Exam = {
      id: examId,
      title: 'Physics Paper 2026',
      status: 'sealed',
      timelock_mode: 'beacon',
      threshold_k: 2,
      total_n: 2,
      release_at: '2026-12-25T16:00:00.000Z',
      assembler_id: sampleProfile.id,
      num_questions: 20,
      merkle_root: 'ab'.repeat(32),
      ciphertext_sha256: 'cd'.repeat(32),
      drand_round: null,
      sealed_at: '2026-12-25T12:00:00.000Z',
      closed_at: null,
      created_at: '2026-12-25T10:00:00.000Z',
    };

    function makeExamAdapter(recordsMap: Record<string, ExamDetailRecords>): ApiExamAdapter {
      return {
        async listExamsForUser(userId: string): Promise<Exam[]> {
          return Object.values(recordsMap)
            .filter(
              (rec) =>
                rec.exam.assembler_id === userId ||
                rec.participants.some((p) => p.profile.id === userId)
            )
            .map((rec) => rec.exam);
        },
        async getExamDetailRecords(id: string, callerId: string): Promise<ExamDetailRecords | null> {
          const rec = recordsMap[id] ?? null;
          if (!rec) {
            return null;
          }
          const isAuthorized =
            rec.exam.assembler_id === callerId ||
            rec.participants.some((p) => p.profile.id === callerId);
          if (!isAuthorized) {
            throw new AppError('FORBIDDEN', 'You are not a participant in this exam');
          }
          return rec;
        },
        async getExamReleaseStatusRecords(
          id: string,
          callerId: string
        ): Promise<ExamReleaseStatusRecords | null> {
          const rec = recordsMap[id] ?? null;
          if (!rec) {
            return null;
          }
          const isAuthorized =
            rec.exam.assembler_id === callerId ||
            rec.participants.some((p) => p.profile.id === callerId);
          if (!isAuthorized) {
            throw new AppError('FORBIDDEN', 'You are not a participant in this exam');
          }
          return {
            exam: rec.exam,
            custodians: rec.participants
              .filter((p) => p.role === 'custodian')
              .map((p) => ({
                custodian_id: p.profile.id,
                display_name: p.profile.display_name,
              })),
            releases: rec.releases,
            fallbackApprovalsCount: rec.fallbackApprovalsCount,
          };
        },
        async getExamSubmissions(): Promise<Submission[] | null> {
          return [];
        },
        async getExamCiphertext(): Promise<ExamCiphertextResponse | null> {
          return null;
        },
        async getMyShare(): Promise<MyShareResponse | null> {
          return null;
        },
        async getMyReleases(): Promise<MyReleasesResponse | null> {
          return null;
        },
        async getExamRuns(): Promise<Run[] | null> {
          return null;
        },
        async getExamCustody(): Promise<ExamCustodyResponse | null> {
          return null;
        },
        async getPublicCommitment(): Promise<Commitment | null> {
          return null;
        },
        async getPublicReveal(): Promise<Paper | null> {
          return null;
        },
        async getPublicCopyStatus(): Promise<CopyStatus> {
          return { valid: false };
        },
        async setDemoReleaseAt(): Promise<Exam | null> {
          return null;
        },
        async getHandoffByCode(): Promise<Handoff | null> {
          return null;
        },
        async tamperDemoCustody(): Promise<{ tampered: true; seq: number } | null> {
          return null;
        },
        async restoreDemoCustody(): Promise<{ restored: true } | null> {
          return null;
        },
      };
    }

    it('returns 401 UNAUTHENTICATED, 403 FORBIDDEN for unenrolled/nonparticipant, 422 for invalid UUID, and 404 for missing exam', async () => {
      const localApp = createApp({
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: makeExamAdapter({
          [examId]: {
            exam: baseExam,
            participants: [
              { profile: sampleProfile, role: 'authority' },
              { profile: setterProfile, role: 'setter' },
            ],
            submittedSetterIds: [],
            claimedCustodianIds: [],
            releases: [],
            fallbackApprovalsCount: 0,
            ciphertextReceivedCentreIds: [],
            issuedRunsByCentre: {},
            submissionsCount: 0,
          },
        }),
      });

      const unauth = await request(localApp).get(`/api/v1/exams/${examId}`);
      expect(unauth.status).toBe(401);
      expect(unauth.body.error.code).toBe('UNAUTHENTICATED');

      const unenrolled = await request(localApp)
        .get(`/api/v1/exams/${examId}`)
        .set('Authorization', 'Bearer valid-unenrolled');
      expect(unenrolled.status).toBe(403);
      expect(unenrolled.body.error.code).toBe('FORBIDDEN');

      const invalidId = await request(localApp)
        .get('/api/v1/exams/not-a-uuid')
        .set('Authorization', 'Bearer valid-enrolled');
      expect(invalidId.status).toBe(422);
      expect(invalidId.body.error.code).toBe('VALIDATION');

      const missing = await request(localApp)
        .get(`/api/v1/exams/${missingExamId}`)
        .set('Authorization', 'Bearer valid-enrolled');
      expect(missing.status).toBe(404);
      expect(missing.body.error.code).toBe('NOT_FOUND');

      const nonParticipant = await request(localApp)
        .get(`/api/v1/exams/${examId}`)
        .set('Authorization', 'Bearer valid-outsider');
      expect(nonParticipant.status).toBe(403);
      expect(nonParticipant.body.error.code).toBe('FORBIDDEN');
    });

    it('redacts secret fields and populates role-scoped RosterEntry.state defaults and issued runs', async () => {
      const leakyExam = {
        ...baseExam,
        ciphertext_b64: 'SECRET_CIPHERTEXT',
        reveal_json: { secret: 'SECRET_REVEAL' },
        fp_master_b64: 'SECRET_FP_MASTER',
      } as unknown as Exam;

      const localApp = createApp({
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: makeExamAdapter({
          [examId]: {
            exam: leakyExam,
            participants: [
              { profile: sampleProfile, role: 'authority' },
              { profile: setterProfile, role: 'setter' },
              { profile: custodian1, role: 'custodian' },
              { profile: custodian2, role: 'custodian' },
              { profile: centreProfile, role: 'centre' },
            ],
            submittedSetterIds: [setterProfile.id],
            claimedCustodianIds: [custodian1.id],
            releases: [{ custodian_id: custodian1.id, released_at: '2026-12-25T15:00:00.000Z' }],
            fallbackApprovalsCount: 1,
            ciphertextReceivedCentreIds: [centreProfile.id],
            issuedRunsByCentre: { [centreProfile.id]: 2 },
            submissionsCount: 3,
          },
        }),
        now: () => new Date('2026-12-25T15:59:58.500Z'),
      });

      const res = await request(localApp)
        .get(`/api/v1/exams/${examId}`)
        .set('Authorization', 'Bearer valid-centre');

      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);
      expect(examDetailSchema.safeParse(res.body.data).success).toBe(true);
      expect(res.text).not.toContain('SECRET_CIPHERTEXT');
      expect(res.text).not.toContain('SECRET_REVEAL');
      expect(res.text).not.toContain('SECRET_FP_MASTER');
      expect(res.body.data.my_role).toBe('centre');
      expect(res.body.data.submissions_count).toBe(3);

      expect(res.body.data.roster).toEqual([
        { profile: sampleProfile, role: 'authority', state: {} },
        { profile: setterProfile, role: 'setter', state: { submitted: true } },
        {
          profile: custodian1,
          role: 'custodian',
          state: { claimed: true, released: true },
        },
        {
          profile: custodian2,
          role: 'custodian',
          state: { claimed: false, released: false },
        },
        {
          profile: centreProfile,
          role: 'centre',
          state: { ciphertext_received: true, runs: 2 },
        },
      ]);

      expect(res.body.data.release).toEqual({
        k: 2,
        n: 2,
        beacon_open: false,
        beacon_kind: null,
        seconds_remaining: 2,
        released: [
          {
            custodian_id: custodian1.id,
            display_name: 'Custodian One',
            released_at: '2026-12-25T15:00:00.000Z',
          },
        ],
        pending: [{ custodian_id: custodian2.id, display_name: 'Custodian Two' }],
        fallback: { approvals: 1, needed: 2 },
      });
    });

    it('returns pre-seal role-scoped defaults and applies CCR-9 countdown and quorum override rules', async () => {
      const preSealExam: Exam = {
        ...baseExam,
        status: 'collecting',
        num_questions: null,
        merkle_root: null,
        ciphertext_sha256: null,
        sealed_at: null,
      };
      const baseRecords: ExamDetailRecords = {
        exam: preSealExam,
        participants: [
          { profile: sampleProfile, role: 'authority' },
          { profile: setterProfile, role: 'setter' },
          { profile: custodian1, role: 'custodian' },
          { profile: custodian2, role: 'custodian' },
          { profile: centreProfile, role: 'centre' },
        ],
        submittedSetterIds: [],
        claimedCustodianIds: [],
        releases: [],
        fallbackApprovalsCount: 0,
        ciphertextReceivedCentreIds: [],
        issuedRunsByCentre: {},
        submissionsCount: 0,
      };

      let currentNow = new Date('2026-12-25T16:00:00.000Z');
      const atReleaseApp = createApp({
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: makeExamAdapter({ [examId]: baseRecords }),
        now: () => currentNow,
      });

      const atT0 = await request(atReleaseApp)
        .get(`/api/v1/exams/${examId}`)
        .set('Authorization', 'Bearer valid-enrolled');
      expect(atT0.status).toBe(200);
      expect(atT0.body.data.roster).toEqual([
        { profile: sampleProfile, role: 'authority', state: {} },
        { profile: setterProfile, role: 'setter', state: { submitted: false } },
        { profile: custodian1, role: 'custodian', state: { claimed: false, released: false } },
        { profile: custodian2, role: 'custodian', state: { claimed: false, released: false } },
        { profile: centreProfile, role: 'centre', state: { ciphertext_received: false, runs: 0 } },
      ]);
      expect(atT0.body.data.release.beacon_open).toBe(true);
      expect(atT0.body.data.release.beacon_kind).toBe('time');
      expect(atT0.body.data.release.seconds_remaining).toBe(0);

      currentNow = new Date('2026-12-25T16:05:00.000Z');
      const afterT0 = await request(atReleaseApp)
        .get(`/api/v1/exams/${examId}`)
        .set('Authorization', 'Bearer valid-enrolled');
      expect(afterT0.body.data.release.beacon_open).toBe(true);
      expect(afterT0.body.data.release.beacon_kind).toBe('time');
      expect(afterT0.body.data.release.seconds_remaining).toBe(0);

      const overrideApp = createApp({
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: makeExamAdapter({
          [examId]: {
            ...baseRecords,
            fallbackApprovalsCount: 2,
          },
        }),
        now: () => new Date('2026-12-25T15:30:00.000Z'),
      });
      const overrideRes = await request(overrideApp)
        .get(`/api/v1/exams/${examId}`)
        .set('Authorization', 'Bearer valid-enrolled');
      expect(overrideRes.status).toBe(200);
      expect(overrideRes.body.data.release.beacon_open).toBe(true);
      expect(overrideRes.body.data.release.beacon_kind).toBe('quorum_override');
      expect(overrideRes.body.data.release.seconds_remaining).toBe(0);
      expect(overrideRes.body.data.release.fallback).toEqual({ approvals: 2, needed: 2 });
    });

    it('checks caller authorization before loading protected detail queries and handles detail query errors for authorized callers', async () => {
      const queriedTables: string[] = [];
      let failSubmissions = true;

      function makeMockSupabaseClient(): SupabaseClient {
        return {
          from(table: string) {
            queriedTables.push(table);
            let selectedColumns = '';
            let hasProfileFilter = false;

            const builder = {
              select(cols: string) {
                selectedColumns = cols;
                return builder;
              },
              eq(col: string, _val: string) {
                if (col === 'profile_id') {
                  hasProfileFilter = true;
                }
                return builder;
              },
              not() {
                return builder;
              },
              maybeSingle() {
                if (table === 'exams') {
                  return Promise.resolve({ data: baseExam, error: null });
                }
                if (table === 'exam_participants' && hasProfileFilter) {
                  return Promise.resolve({ data: null, error: null });
                }
                return Promise.resolve({ data: null, error: null });
              },
              then(
                onFulfilled: (value: { data: unknown; error: unknown }) => unknown,
                onRejected?: (reason: unknown) => unknown
              ) {
                let result: { data: unknown; error: unknown };
                if (table === 'submissions' && failSubmissions) {
                  result = { data: null, error: { message: 'db error' } };
                } else if (table === 'exam_participants' && !selectedColumns.includes('profiles')) {
                  result = { data: [], error: null };
                } else {
                  result = { data: [], error: null };
                }
                return Promise.resolve(result).then(onFulfilled, onRejected);
              },
            };
            return builder;
          },
        } as unknown as SupabaseClient;
      }

      const supabaseAdapter = createSupabaseExamAdapter(makeMockSupabaseClient());
      const localApp = createApp({
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: supabaseAdapter,
      });

      const forbiddenRes = await request(localApp)
        .get(`/api/v1/exams/${examId}`)
        .set('Authorization', 'Bearer valid-outsider');
      expect(forbiddenRes.status).toBe(403);
      expect(forbiddenRes.body.error.code).toBe('FORBIDDEN');
      expect(queriedTables).toEqual(['exams', 'exam_participants']);

      queriedTables.length = 0;
      const authorizedErrRes = await request(localApp)
        .get(`/api/v1/exams/${examId}`)
        .set('Authorization', 'Bearer valid-enrolled');
      expect(authorizedErrRes.status).toBe(500);
      expect(authorizedErrRes.body.error.code).toBe('INTERNAL');
      expect(queriedTables).toContain('submissions');

      failSubmissions = false;
      queriedTables.length = 0;
      const authorizedOkRes = await request(localApp)
        .get(`/api/v1/exams/${examId}`)
        .set('Authorization', 'Bearer valid-enrolled');
      expect(authorizedOkRes.status).toBe(200);
      expect(authorizedOkRes.body.data.my_role).toBe('authority');
    });

    it('returns 500 INTERNAL without running protected detail queries when membership lookup fails', async () => {
      const queriedTables: string[] = [];

      const mockClient = {
        from(table: string) {
          queriedTables.push(table);
          let hasProfileFilter = false;

          const builder = {
            select() {
              return builder;
            },
            eq(col: string) {
              if (col === 'profile_id') {
                hasProfileFilter = true;
              }
              return builder;
            },
            maybeSingle() {
              if (table === 'exams') {
                return Promise.resolve({ data: baseExam, error: null });
              }
              if (table === 'exam_participants' && hasProfileFilter) {
                return Promise.resolve({
                  data: null,
                  error: { message: 'membership lookup failed' },
                });
              }
              return Promise.resolve({ data: null, error: null });
            },
          };
          return builder;
        },
      } as unknown as SupabaseClient;

      const localApp = createApp({
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: createSupabaseExamAdapter(mockClient),
      });

      const res = await request(localApp)
        .get(`/api/v1/exams/${examId}`)
        .set('Authorization', 'Bearer valid-enrolled');

      expect(res.status).toBe(500);
      expect(res.body).toEqual({
        ok: false,
        error: {
          code: 'INTERNAL',
          message: 'Failed to verify exam access',
        },
      });
      expect(queriedTables).toEqual(['exams', 'exam_participants']);
    });
  });

  describe('GET /api/v1/exams (Route #7)', () => {
    const exam1Id = '11111111-1111-4111-8111-111111111111';
    const exam2Id = '22222222-2222-4222-8222-222222222222';
    const setterProfile: Profile = {
      id: '00000000-0000-4000-8000-000000000002',
      role: 'setter',
      display_name: 'Setter Alpha',
      sign_pub: 'c2lnbl9zZXR0ZXI=',
      box_pub: 'Ym94X3NldHRlcg==',
      centre_code: null,
      city: null,
      lat: null,
      lng: null,
      telegram_linked: false,
    };
    const outsiderProfile: Profile = {
      id: '00000000-0000-4000-8000-000000000006',
      role: 'setter',
      display_name: 'Outsider',
      sign_pub: 'c2lnbl9vdXQ=',
      box_pub: 'Ym94X291dA==',
      centre_code: null,
      city: null,
      lat: null,
      lng: null,
      telegram_linked: false,
    };

    const enrolledProfiles: Record<string, Profile> = {
      [sampleProfile.id]: sampleProfile,
      [setterProfile.id]: setterProfile,
      [outsiderProfile.id]: outsiderProfile,
    };

    const exam1: Exam = {
      id: exam1Id,
      title: 'Chemistry Paper 2026',
      status: 'collecting',
      timelock_mode: 'beacon',
      threshold_k: 2,
      total_n: 3,
      release_at: '2026-12-25T16:00:00.000Z',
      assembler_id: sampleProfile.id,
      num_questions: null,
      merkle_root: null,
      ciphertext_sha256: null,
      drand_round: null,
      sealed_at: null,
      closed_at: null,
      created_at: '2026-12-25T11:00:00.000Z',
    };

    const exam2: Exam = {
      id: exam2Id,
      title: 'Math Paper 2026',
      status: 'sealed',
      timelock_mode: 'beacon',
      threshold_k: 2,
      total_n: 2,
      release_at: '2026-12-25T17:00:00.000Z',
      assembler_id: '00000000-0000-4000-8000-000000000077',
      num_questions: 15,
      merkle_root: 'ab'.repeat(32),
      ciphertext_sha256: 'cd'.repeat(32),
      drand_round: null,
      sealed_at: '2026-12-25T12:00:00.000Z',
      closed_at: null,
      created_at: '2026-12-25T10:00:00.000Z',
    };

    const leakyExam1 = {
      ...exam1,
      ciphertext_b64: 'SECRET_CIPHERTEXT_7',
      reveal_json: { secret: 'SECRET_REVEAL_7' },
      fp_master_b64: 'SECRET_FP_MASTER_7',
    } as unknown as Exam;

    const examAdapter: ApiExamAdapter = {
      async listExamsForUser(userId: string): Promise<Exam[]> {
        const all = [
          { exam: leakyExam1, participants: [setterProfile.id] },
          { exam: exam2, participants: [] as string[] },
        ];
        return all
          .filter(
            (entry) =>
              entry.exam.assembler_id === userId || entry.participants.includes(userId)
          )
          .map((entry) => entry.exam);
      },
      async getExamDetailRecords(): Promise<ExamDetailRecords | null> {
        return null;
      },
      async getExamReleaseStatusRecords(): Promise<ExamReleaseStatusRecords | null> {
        return null;
      },
      async getExamSubmissions(): Promise<Submission[] | null> {
        return null;
      },
      async getExamCiphertext(): Promise<ExamCiphertextResponse | null> {
        return null;
      },
      async getMyShare(): Promise<MyShareResponse | null> {
        return null;
      },
      async getMyReleases(): Promise<MyReleasesResponse | null> {
        return null;
      },
      async getExamRuns(): Promise<Run[] | null> {
        return null;
      },
      async getExamCustody(): Promise<ExamCustodyResponse | null> {
        return null;
      },
      async getPublicCommitment(): Promise<Commitment | null> {
        return null;
      },
      async getPublicReveal(): Promise<Paper | null> {
        return null;
      },
      async getPublicCopyStatus(): Promise<CopyStatus> {
        return { valid: false };
      },
      async setDemoReleaseAt(): Promise<Exam | null> {
        return null;
      },
      async getHandoffByCode(): Promise<Handoff | null> {
        return null;
      },
      async tamperDemoCustody(): Promise<{ tampered: true; seq: number } | null> {
        return null;
      },
      async restoreDemoCustody(): Promise<{ restored: true } | null> {
        return null;
      },
    };

    it('returns 401 UNAUTHENTICATED without token and 403 FORBIDDEN when user has no profile', async () => {
      const localApp = createApp({
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter,
      });

      const unauth = await request(localApp).get('/api/v1/exams');
      expect(unauth.status).toBe(401);
      expect(unauth.body.error.code).toBe('UNAUTHENTICATED');

      const unenrolled = await request(localApp)
        .get('/api/v1/exams')
        .set('Authorization', 'Bearer valid-unenrolled');
      expect(unenrolled.status).toBe(403);
      expect(unenrolled.body.error.code).toBe('FORBIDDEN');
    });

    it('filters exams by participant or assembler membership and redacts secret fields', async () => {
      const localApp = createApp({
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter,
      });

      const asAssembler = await request(localApp)
        .get('/api/v1/exams')
        .set('Authorization', 'Bearer valid-enrolled');
      expect(asAssembler.status).toBe(200);
      expect(asAssembler.body.ok).toBe(true);
      expect(asAssembler.body.data).toEqual([exam1]);
      expect(examSchema.safeParse(asAssembler.body.data[0]).success).toBe(true);
      expect(asAssembler.text).not.toContain('SECRET_CIPHERTEXT_7');
      expect(asAssembler.text).not.toContain('SECRET_REVEAL_7');
      expect(asAssembler.text).not.toContain('SECRET_FP_MASTER_7');

      const asParticipant = await request(localApp)
        .get('/api/v1/exams')
        .set('Authorization', 'Bearer valid-setter');
      expect(asParticipant.status).toBe(200);
      expect(asParticipant.body.data).toEqual([exam1]);

      const asOutsider = await request(localApp)
        .get('/api/v1/exams')
        .set('Authorization', 'Bearer valid-outsider');
      expect(asOutsider.status).toBe(200);
      expect(asOutsider.body).toEqual({ ok: true, data: [] });
    });
  });

  describe('GET /api/v1/exams/:id/release-status (Route #20)', () => {
    const examId = '11111111-1111-4111-8111-111111111111';
    const missingExamId = '22222222-2222-4222-8222-222222222222';
    const custodian1: Profile = {
      id: '00000000-0000-4000-8000-000000000003',
      role: 'custodian',
      display_name: 'Custodian One',
      sign_pub: 'c2lnbl9jMQ==',
      box_pub: 'Ym94X2Mx',
      centre_code: null,
      city: null,
      lat: null,
      lng: null,
      telegram_linked: false,
    };
    const custodian2: Profile = {
      id: '00000000-0000-4000-8000-000000000004',
      role: 'custodian',
      display_name: 'Custodian Two',
      sign_pub: 'c2lnbl9jMg==',
      box_pub: 'Ym94X2My',
      centre_code: null,
      city: null,
      lat: null,
      lng: null,
      telegram_linked: false,
    };
    const outsiderProfile: Profile = {
      id: '00000000-0000-4000-8000-000000000006',
      role: 'setter',
      display_name: 'Outsider',
      sign_pub: 'c2lnbl9vdXQ=',
      box_pub: 'Ym94X291dA==',
      centre_code: null,
      city: null,
      lat: null,
      lng: null,
      telegram_linked: false,
    };

    const enrolledProfiles: Record<string, Profile> = {
      [sampleProfile.id]: sampleProfile,
      [custodian1.id]: custodian1,
      [custodian2.id]: custodian2,
      [outsiderProfile.id]: outsiderProfile,
    };

    const baseExam: Exam = {
      id: examId,
      title: 'Biology Paper 2026',
      status: 'sealed',
      timelock_mode: 'beacon',
      threshold_k: 2,
      total_n: 2,
      release_at: '2026-12-25T18:00:00.000Z',
      assembler_id: sampleProfile.id,
      num_questions: 20,
      merkle_root: 'ab'.repeat(32),
      ciphertext_sha256: 'cd'.repeat(32),
      drand_round: null,
      sealed_at: '2026-12-25T12:00:00.000Z',
      closed_at: null,
      created_at: '2026-12-25T10:00:00.000Z',
    };

    function makeReleaseAdapter(
      recordsMap: Record<string, ExamReleaseStatusRecords>
    ): ApiExamAdapter {
      return {
        async listExamsForUser(): Promise<Exam[]> {
          return [];
        },
        async getExamDetailRecords(): Promise<ExamDetailRecords | null> {
          return null;
        },
        async getExamReleaseStatusRecords(
          id: string,
          callerId: string
        ): Promise<ExamReleaseStatusRecords | null> {
          const rec = recordsMap[id] ?? null;
          if (!rec) {
            return null;
          }
          const isAuthorized =
            rec.exam.assembler_id === callerId ||
            rec.custodians.some((c) => c.custodian_id === callerId);
          if (!isAuthorized) {
            throw new AppError('FORBIDDEN', 'You are not a participant in this exam');
          }
          return rec;
        },
        async getExamSubmissions(): Promise<Submission[] | null> {
          return null;
        },
        async getExamCiphertext(): Promise<ExamCiphertextResponse | null> {
          return null;
        },
        async getMyShare(): Promise<MyShareResponse | null> {
          return null;
        },
        async getMyReleases(): Promise<MyReleasesResponse | null> {
          return null;
        },
        async getExamRuns(): Promise<Run[] | null> {
          return null;
        },
        async getExamCustody(): Promise<ExamCustodyResponse | null> {
          return null;
        },
        async getPublicCommitment(): Promise<Commitment | null> {
          return null;
        },
        async getPublicReveal(): Promise<Paper | null> {
          return null;
        },
        async getPublicCopyStatus(): Promise<CopyStatus> {
          return { valid: false };
        },
        async setDemoReleaseAt(): Promise<Exam | null> {
          return null;
        },
        async getHandoffByCode(): Promise<Handoff | null> {
          return null;
        },
        async tamperDemoCustody(): Promise<{ tampered: true; seq: number } | null> {
          return null;
        },
        async restoreDemoCustody(): Promise<{ restored: true } | null> {
          return null;
        },
      };
    }

    it('enforces auth, UUID validation, 404 missing exam, and 403 non-participant', async () => {
      const localApp = createApp({
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: makeReleaseAdapter({
          [examId]: {
            exam: baseExam,
            custodians: [
              { custodian_id: custodian1.id, display_name: custodian1.display_name },
              { custodian_id: custodian2.id, display_name: custodian2.display_name },
            ],
            releases: [],
            fallbackApprovalsCount: 0,
          },
        }),
      });

      const unauth = await request(localApp).get(`/api/v1/exams/${examId}/release-status`);
      expect(unauth.status).toBe(401);
      expect(unauth.body.error.code).toBe('UNAUTHENTICATED');

      const unenrolled = await request(localApp)
        .get(`/api/v1/exams/${examId}/release-status`)
        .set('Authorization', 'Bearer valid-unenrolled');
      expect(unenrolled.status).toBe(403);
      expect(unenrolled.body.error.code).toBe('FORBIDDEN');

      const invalidId = await request(localApp)
        .get('/api/v1/exams/not-a-uuid/release-status')
        .set('Authorization', 'Bearer valid-enrolled');
      expect(invalidId.status).toBe(422);
      expect(invalidId.body.error.code).toBe('VALIDATION');

      const missing = await request(localApp)
        .get(`/api/v1/exams/${missingExamId}/release-status`)
        .set('Authorization', 'Bearer valid-enrolled');
      expect(missing.status).toBe(404);
      expect(missing.body.error.code).toBe('NOT_FOUND');

      const nonParticipant = await request(localApp)
        .get(`/api/v1/exams/${examId}/release-status`)
        .set('Authorization', 'Bearer valid-outsider');
      expect(nonParticipant.status).toBe(403);
      expect(nonParticipant.body.error.code).toBe('FORBIDDEN');
    });

    it('returns pending/released custodians, time release countdown, and quorum override per CCR-9', async () => {
      let currentNow = new Date('2026-12-25T17:59:58.500Z');
      const localApp = createApp({
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: makeReleaseAdapter({
          [examId]: {
            exam: baseExam,
            custodians: [
              { custodian_id: custodian1.id, display_name: custodian1.display_name },
              { custodian_id: custodian2.id, display_name: custodian2.display_name },
            ],
            releases: [{ custodian_id: custodian1.id, released_at: '2026-12-25T17:00:00.000Z' }],
            fallbackApprovalsCount: 1,
          },
        }),
        now: () => currentNow,
      });

      const beforeT0 = await request(localApp)
        .get(`/api/v1/exams/${examId}/release-status`)
        .set('Authorization', 'Bearer valid-custodian-1');
      expect(beforeT0.status).toBe(200);
      expect(beforeT0.body.ok).toBe(true);
      expect(releaseStatusSchema.safeParse(beforeT0.body.data).success).toBe(true);
      expect(beforeT0.body.data).toEqual({
        k: 2,
        n: 2,
        beacon_open: false,
        beacon_kind: null,
        seconds_remaining: 2,
        released: [
          {
            custodian_id: custodian1.id,
            display_name: 'Custodian One',
            released_at: '2026-12-25T17:00:00.000Z',
          },
        ],
        pending: [{ custodian_id: custodian2.id, display_name: 'Custodian Two' }],
        fallback: { approvals: 1, needed: 2 },
      });

      currentNow = new Date('2026-12-25T18:05:00.000Z');
      const afterT0 = await request(localApp)
        .get(`/api/v1/exams/${examId}/release-status`)
        .set('Authorization', 'Bearer valid-enrolled');
      expect(afterT0.status).toBe(200);
      expect(afterT0.body.data.beacon_open).toBe(true);
      expect(afterT0.body.data.beacon_kind).toBe('time');
      expect(afterT0.body.data.seconds_remaining).toBe(0);

      const overrideApp = createApp({
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: makeReleaseAdapter({
          [examId]: {
            exam: baseExam,
            custodians: [
              { custodian_id: custodian1.id, display_name: custodian1.display_name },
              { custodian_id: custodian2.id, display_name: custodian2.display_name },
            ],
            releases: [],
            fallbackApprovalsCount: 2,
          },
        }),
        now: () => new Date('2026-12-25T17:30:00.000Z'),
      });
      const overrideRes = await request(overrideApp)
        .get(`/api/v1/exams/${examId}/release-status`)
        .set('Authorization', 'Bearer valid-enrolled');
      expect(overrideRes.status).toBe(200);
      expect(overrideRes.body.data.beacon_open).toBe(true);
      expect(overrideRes.body.data.beacon_kind).toBe('quorum_override');
      expect(overrideRes.body.data.seconds_remaining).toBe(0);
      expect(overrideRes.body.data.fallback).toEqual({ approvals: 2, needed: 2 });
    });

    it('checks authorization before loading protected release/custodian details and handles query errors', async () => {
      const queriedTables: string[] = [];
      let failMembership = false;
      let failReleases = true;

      const mockClient = {
        from(table: string) {
          queriedTables.push(table);
          let hasProfileFilter = false;

          const builder = {
            select() {
              return builder;
            },
            eq(col: string) {
              if (col === 'profile_id') {
                hasProfileFilter = true;
              }
              return builder;
            },
            maybeSingle() {
              if (table === 'exams') {
                return Promise.resolve({ data: baseExam, error: null });
              }
              if (table === 'exam_participants' && hasProfileFilter) {
                if (failMembership) {
                  return Promise.resolve({
                    data: null,
                    error: { message: 'membership error' },
                  });
                }
                return Promise.resolve({ data: null, error: null });
              }
              return Promise.resolve({ data: null, error: null });
            },
            then(
              onFulfilled: (value: { data: unknown; error: unknown }) => unknown,
              onRejected?: (reason: unknown) => unknown
            ) {
              const result =
                table === 'releases' && failReleases
                  ? { data: null, error: { message: 'releases error' } }
                  : { data: [], error: null };
              return Promise.resolve(result).then(onFulfilled, onRejected);
            },
          };
          return builder;
        },
      } as unknown as SupabaseClient;

      const localApp = createApp({
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: createSupabaseExamAdapter(mockClient),
      });

      const forbiddenRes = await request(localApp)
        .get(`/api/v1/exams/${examId}/release-status`)
        .set('Authorization', 'Bearer valid-outsider');
      expect(forbiddenRes.status).toBe(403);
      expect(forbiddenRes.body.error.code).toBe('FORBIDDEN');
      expect(queriedTables).toEqual(['exams', 'exam_participants']);

      failMembership = true;
      queriedTables.length = 0;
      const membershipErrRes = await request(localApp)
        .get(`/api/v1/exams/${examId}/release-status`)
        .set('Authorization', 'Bearer valid-enrolled');
      expect(membershipErrRes.status).toBe(500);
      expect(membershipErrRes.body).toEqual({
        ok: false,
        error: {
          code: 'INTERNAL',
          message: 'Failed to verify exam access',
        },
      });
      expect(queriedTables).toEqual(['exams', 'exam_participants']);

      failMembership = false;
      queriedTables.length = 0;
      const releasesErrRes = await request(localApp)
        .get(`/api/v1/exams/${examId}/release-status`)
        .set('Authorization', 'Bearer valid-enrolled');
      expect(releasesErrRes.status).toBe(500);
      expect(releasesErrRes.body.error.code).toBe('INTERNAL');
      expect(queriedTables).toContain('releases');

      failReleases = false;
      queriedTables.length = 0;
      const okRes = await request(localApp)
        .get(`/api/v1/exams/${examId}/release-status`)
        .set('Authorization', 'Bearer valid-enrolled');
      expect(okRes.status).toBe(200);
      expect(okRes.body.data.fallback).toEqual({ approvals: 0, needed: 2 });
    });
  });

  describe('GET /api/v1/exams/:id/submissions (Route #11)', () => {
    const examId = '11111111-1111-4111-8111-111111111111';
    const missingExamId = '22222222-2222-4222-8222-222222222222';
    const setterProfile: Profile = {
      id: '00000000-0000-4000-8000-000000000002',
      role: 'setter',
      display_name: 'Setter Alpha',
      sign_pub: 'c2lnbl9zZXR0ZXI=',
      box_pub: 'Ym94X3NldHRlcg==',
      centre_code: null,
      city: null,
      lat: null,
      lng: null,
      telegram_linked: false,
    };
    const otherAuthorityProfile: Profile = {
      id: '00000000-0000-4000-8000-000000000007',
      role: 'authority',
      display_name: 'Other Authority',
      sign_pub: 'c2lnbl9hdXRoMg==',
      box_pub: 'Ym94X2F1dGgy',
      centre_code: null,
      city: null,
      lat: null,
      lng: null,
      telegram_linked: false,
    };

    const enrolledProfiles: Record<string, Profile> = {
      [sampleProfile.id]: sampleProfile,
      [setterProfile.id]: setterProfile,
      [otherAuthorityProfile.id]: otherAuthorityProfile,
    };

    const baseExam: Exam = {
      id: examId,
      title: 'History Paper 2026',
      status: 'collecting',
      timelock_mode: 'beacon',
      threshold_k: 2,
      total_n: 2,
      release_at: '2026-12-25T18:00:00.000Z',
      assembler_id: sampleProfile.id,
      num_questions: null,
      merkle_root: null,
      ciphertext_sha256: null,
      drand_round: null,
      sealed_at: null,
      closed_at: null,
      created_at: '2026-12-25T10:00:00.000Z',
    };

    const sampleSubmission: Submission = {
      id: '33333333-3333-4333-8333-333333333333',
      setter_id: setterProfile.id,
      section_label: 'Section A',
      envelope: {
        from_pub: setterProfile.box_pub,
        nonce: 'bm9uY2U=',
        ct: 'Y2lwaGVydGV4dA==',
      },
      created_at: '2026-12-25T11:30:00.000Z',
    };

    function makeSubmissionsAdapter(
      recordsMap: Record<string, { exam: Exam; participants: string[]; submissions: Submission[] }>
    ): ApiExamAdapter {
      return {
        async listExamsForUser(): Promise<Exam[]> {
          return [];
        },
        async getExamDetailRecords(): Promise<ExamDetailRecords | null> {
          return null;
        },
        async getExamReleaseStatusRecords(): Promise<ExamReleaseStatusRecords | null> {
          return null;
        },
        async getExamSubmissions(id: string, callerId: string): Promise<Submission[] | null> {
          const rec = recordsMap[id] ?? null;
          if (!rec) {
            return null;
          }
          const isAuthorized =
            rec.exam.assembler_id === callerId || rec.participants.includes(callerId);
          if (!isAuthorized) {
            throw new AppError('FORBIDDEN', 'You are not authorized to access this exam');
          }
          return rec.submissions;
        },
        async getExamCiphertext(): Promise<ExamCiphertextResponse | null> {
          return null;
        },
        async getMyShare(): Promise<MyShareResponse | null> {
          return null;
        },
        async getMyReleases(): Promise<MyReleasesResponse | null> {
          return null;
        },
        async getExamRuns(): Promise<Run[] | null> {
          return null;
        },
        async getExamCustody(): Promise<ExamCustodyResponse | null> {
          return null;
        },
        async getPublicCommitment(): Promise<Commitment | null> {
          return null;
        },
        async getPublicReveal(): Promise<Paper | null> {
          return null;
        },
        async getPublicCopyStatus(): Promise<CopyStatus> {
          return { valid: false };
        },
        async setDemoReleaseAt(): Promise<Exam | null> {
          return null;
        },
        async getHandoffByCode(): Promise<Handoff | null> {
          return null;
        },
        async tamperDemoCustody(): Promise<{ tampered: true; seq: number } | null> {
          return null;
        },
        async restoreDemoCustody(): Promise<{ restored: true } | null> {
          return null;
        },
      };
    }

    it('enforces auth, authority-only access, participant membership, UUID validation, and 404', async () => {
      const localApp = createApp({
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: makeSubmissionsAdapter({
          [examId]: {
            exam: baseExam,
            participants: [sampleProfile.id, setterProfile.id],
            submissions: [sampleSubmission],
          },
        }),
      });

      const unauth = await request(localApp).get(`/api/v1/exams/${examId}/submissions`);
      expect(unauth.status).toBe(401);
      expect(unauth.body.error.code).toBe('UNAUTHENTICATED');

      const unenrolled = await request(localApp)
        .get(`/api/v1/exams/${examId}/submissions`)
        .set('Authorization', 'Bearer valid-unenrolled');
      expect(unenrolled.status).toBe(403);
      expect(unenrolled.body.error.code).toBe('FORBIDDEN');

      const nonAuthority = await request(localApp)
        .get(`/api/v1/exams/${examId}/submissions`)
        .set('Authorization', 'Bearer valid-setter');
      expect(nonAuthority.status).toBe(403);
      expect(nonAuthority.body.error.code).toBe('FORBIDDEN');

      const nonParticipantAuthority = await request(localApp)
        .get(`/api/v1/exams/${examId}/submissions`)
        .set('Authorization', 'Bearer valid-other-authority');
      expect(nonParticipantAuthority.status).toBe(403);
      expect(nonParticipantAuthority.body.error.code).toBe('FORBIDDEN');

      const invalidId = await request(localApp)
        .get('/api/v1/exams/not-a-uuid/submissions')
        .set('Authorization', 'Bearer valid-enrolled');
      expect(invalidId.status).toBe(422);
      expect(invalidId.body.error.code).toBe('VALIDATION');

      const missing = await request(localApp)
        .get(`/api/v1/exams/${missingExamId}/submissions`)
        .set('Authorization', 'Bearer valid-enrolled');
      expect(missing.status).toBe(404);
      expect(missing.body.error.code).toBe('NOT_FOUND');

      const okRes = await request(localApp)
        .get(`/api/v1/exams/${examId}/submissions`)
        .set('Authorization', 'Bearer valid-enrolled');
      expect(okRes.status).toBe(200);
      expect(okRes.body).toEqual({
        ok: true,
        data: [sampleSubmission],
      });
      expect(submissionSchema.safeParse(okRes.body.data[0]).success).toBe(true);
    });

    it('checks authority membership before querying submissions and handles DB errors', async () => {
      const queriedTables: string[] = [];
      let failMembership = false;
      let failSubmissions = true;

      const mockClient = {
        from(table: string) {
          queriedTables.push(table);
          let hasProfileFilter = false;

          const builder = {
            select() {
              return builder;
            },
            eq(col: string) {
              if (col === 'profile_id') {
                hasProfileFilter = true;
              }
              return builder;
            },
            maybeSingle() {
              if (table === 'exams') {
                return Promise.resolve({ data: baseExam, error: null });
              }
              if (table === 'exam_participants' && hasProfileFilter) {
                if (failMembership) {
                  return Promise.resolve({
                    data: null,
                    error: { message: 'membership error' },
                  });
                }
                return Promise.resolve({ data: null, error: null });
              }
              return Promise.resolve({ data: null, error: null });
            },
            then(
              onFulfilled: (value: { data: unknown; error: unknown }) => unknown,
              onRejected?: (reason: unknown) => unknown
            ) {
              const result =
                table === 'submissions' && failSubmissions
                  ? { data: null, error: { message: 'submissions error' } }
                  : { data: [{ ...sampleSubmission, exam_id: examId }], error: null };
              return Promise.resolve(result).then(onFulfilled, onRejected);
            },
          };
          return builder;
        },
      } as unknown as SupabaseClient;

      const localApp = createApp({
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: createSupabaseExamAdapter(mockClient),
      });

      const forbiddenRes = await request(localApp)
        .get(`/api/v1/exams/${examId}/submissions`)
        .set('Authorization', 'Bearer valid-other-authority');
      expect(forbiddenRes.status).toBe(403);
      expect(forbiddenRes.body.error.code).toBe('FORBIDDEN');
      expect(queriedTables).toEqual(['exams', 'exam_participants']);

      failMembership = true;
      queriedTables.length = 0;
      const membershipErrRes = await request(localApp)
        .get(`/api/v1/exams/${examId}/submissions`)
        .set('Authorization', 'Bearer valid-enrolled');
      expect(membershipErrRes.status).toBe(500);
      expect(membershipErrRes.body).toEqual({
        ok: false,
        error: {
          code: 'INTERNAL',
          message: 'Failed to verify exam access',
        },
      });
      expect(queriedTables).toEqual(['exams', 'exam_participants']);

      failMembership = false;
      queriedTables.length = 0;
      const submissionsErrRes = await request(localApp)
        .get(`/api/v1/exams/${examId}/submissions`)
        .set('Authorization', 'Bearer valid-enrolled');
      expect(submissionsErrRes.status).toBe(500);
      expect(submissionsErrRes.body).toEqual({
        ok: false,
        error: {
          code: 'INTERNAL',
          message: 'Failed to load submissions',
        },
      });
      expect(queriedTables).toEqual(['exams', 'exam_participants', 'submissions']);

      failSubmissions = false;
      queriedTables.length = 0;
      const okRes = await request(localApp)
        .get(`/api/v1/exams/${examId}/submissions`)
        .set('Authorization', 'Bearer valid-enrolled');
      expect(okRes.status).toBe(200);
      expect(okRes.body.data).toEqual([sampleSubmission]);
      expect(okRes.body.data[0]).not.toHaveProperty('exam_id');
    });
  });

  describe('GET /api/v1/exams/:id/ciphertext (Route #13)', () => {
    const examId = '11111111-1111-4111-8111-111111111111';
    const collectingExamId = '22222222-2222-4222-8222-222222222222';
    const missingExamId = '33333333-3333-4333-8333-333333333333';

    const setterProfile: Profile = {
      id: '00000000-0000-4000-8000-000000000002',
      role: 'setter',
      display_name: 'Setter Alpha',
      sign_pub: 'c2lnbl9zZXR0ZXI=',
      box_pub: 'Ym94X3NldHRlcg==',
      centre_code: null,
      city: null,
      lat: null,
      lng: null,
      telegram_linked: false,
    };
    const outsiderProfile: Profile = {
      id: '00000000-0000-4000-8000-000000000006',
      role: 'setter',
      display_name: 'Outsider',
      sign_pub: 'c2lnbl9vdXQ=',
      box_pub: 'Ym94X291dA==',
      centre_code: null,
      city: null,
      lat: null,
      lng: null,
      telegram_linked: false,
    };

    const enrolledProfiles: Record<string, Profile> = {
      [sampleProfile.id]: sampleProfile,
      [setterProfile.id]: setterProfile,
      [outsiderProfile.id]: outsiderProfile,
    };

    const sealedExam: Exam = {
      id: examId,
      title: 'Sealed Exam',
      status: 'sealed',
      timelock_mode: 'beacon',
      threshold_k: 2,
      total_n: 2,
      release_at: '2026-12-25T18:00:00.000Z',
      assembler_id: sampleProfile.id,
      num_questions: 20,
      merkle_root: 'ab'.repeat(32),
      ciphertext_sha256: 'cd'.repeat(32),
      drand_round: null,
      sealed_at: '2026-12-25T12:00:00.000Z',
      closed_at: null,
      created_at: '2026-12-25T10:00:00.000Z',
    };

    const collectingExam: Exam = {
      ...sealedExam,
      id: collectingExamId,
      status: 'collecting',
      num_questions: null,
      merkle_root: null,
      ciphertext_sha256: null,
      sealed_at: null,
    };

    it('enforces auth, UUID validation, 404, 403 non-participant, 409 pre-seal, and returns sealed ciphertext', async () => {
      let queryMode: 'beacon' | 'drand' = 'beacon';
      const mockClient = {
        from(table: string) {
          let selectedCols = '';
          let targetId = '';
          let hasProfileFilter = false;

          const builder = {
            select(cols: string) {
              selectedCols = cols;
              return builder;
            },
            eq(col: string, val: string) {
              if (col === 'id') {
                targetId = val;
              }
              if (col === 'profile_id') {
                hasProfileFilter = true;
              }
              return builder;
            },
            maybeSingle() {
              if (table === 'exams') {
                if (targetId === examId) {
                  return Promise.resolve({
                    data:
                      queryMode === 'drand'
                        ? { ...sealedExam, timelock_mode: 'drand', drand_round: 42 }
                        : sealedExam,
                    error: null,
                  });
                }
                if (targetId === collectingExamId) {
                  return Promise.resolve({ data: collectingExam, error: null });
                }
                return Promise.resolve({ data: null, error: null });
              }
              if (table === 'exam_participants' && hasProfileFilter) {
                return Promise.resolve({
                  data: targetId === examId || targetId === collectingExamId ? null : null,
                  error: null,
                });
              }
              return Promise.resolve({ data: null, error: null });
            },
            single() {
              if (table === 'exams' && selectedCols.includes('ciphertext_b64')) {
                return Promise.resolve({
                  data: {
                    ciphertext_b64: 'ZW5jcnlwdGVkX3BhcGVy',
                    ciphertext_sha256: sealedExam.ciphertext_sha256,
                    merkle_root: sealedExam.merkle_root,
                    num_questions: 20,
                    timelock_mode: queryMode,
                    drand_chain_hash: queryMode === 'drand' ? '8990e7a9aaed2ffed73dbd7092123d6f289930540d7651336225dc172e51b2ce' : null,
                    drand_round: queryMode === 'drand' ? 42 : null,
                    tlock_ct: queryMode === 'drand' ? 'dGxvY2tfY3Q=' : null,
                  },
                  error: null,
                });
              }
              return Promise.resolve({ data: null, error: { message: 'unexpected query' } });
            },
          };
          return builder;
        },
      } as unknown as SupabaseClient;

      const localApp = createApp({
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: createSupabaseExamAdapter(mockClient),
      });

      const unauth = await request(localApp).get(`/api/v1/exams/${examId}/ciphertext`);
      expect(unauth.status).toBe(401);
      expect(unauth.body.error.code).toBe('UNAUTHENTICATED');

      const unenrolled = await request(localApp)
        .get(`/api/v1/exams/${examId}/ciphertext`)
        .set('Authorization', 'Bearer valid-unenrolled');
      expect(unenrolled.status).toBe(403);
      expect(unenrolled.body.error.code).toBe('FORBIDDEN');

      const invalidId = await request(localApp)
        .get('/api/v1/exams/not-a-uuid/ciphertext')
        .set('Authorization', 'Bearer valid-enrolled');
      expect(invalidId.status).toBe(422);
      expect(invalidId.body.error.code).toBe('VALIDATION');

      const missing = await request(localApp)
        .get(`/api/v1/exams/${missingExamId}/ciphertext`)
        .set('Authorization', 'Bearer valid-enrolled');
      expect(missing.status).toBe(404);
      expect(missing.body.error.code).toBe('NOT_FOUND');

      const nonParticipant = await request(localApp)
        .get(`/api/v1/exams/${examId}/ciphertext`)
        .set('Authorization', 'Bearer valid-outsider');
      expect(nonParticipant.status).toBe(403);
      expect(nonParticipant.body.error.code).toBe('FORBIDDEN');

      const preSeal = await request(localApp)
        .get(`/api/v1/exams/${collectingExamId}/ciphertext`)
        .set('Authorization', 'Bearer valid-enrolled');
      expect(preSeal.status).toBe(409);
      expect(preSeal.body.error.code).toBe('CONFLICT');

      const beaconRes = await request(localApp)
        .get(`/api/v1/exams/${examId}/ciphertext`)
        .set('Authorization', 'Bearer valid-enrolled');
      expect(beaconRes.status).toBe(200);
      expect(beaconRes.body).toEqual({
        ok: true,
        data: {
          ciphertext_b64: 'ZW5jcnlwdGVkX3BhcGVy',
          ciphertext_sha256: sealedExam.ciphertext_sha256,
          merkle_root: sealedExam.merkle_root,
          num_questions: 20,
          timelock: {
            mode: 'beacon',
            drand_chain_hash: null,
            drand_round: null,
            tlock_ct: null,
          },
        },
      });

      queryMode = 'drand';
      const drandRes = await request(localApp)
        .get(`/api/v1/exams/${examId}/ciphertext`)
        .set('Authorization', 'Bearer valid-enrolled');
      expect(drandRes.status).toBe(200);
      expect(drandRes.body.data.timelock).toEqual({
        mode: 'drand',
        drand_chain_hash: '8990e7a9aaed2ffed73dbd7092123d6f289930540d7651336225dc172e51b2ce',
        drand_round: 42,
        tlock_ct: 'dGxvY2tfY3Q=',
      });
    });

    it('checks authorization and sealed status before querying ciphertext_b64 and handles DB errors', async () => {
      const queriedSelects: string[] = [];
      let examStatus: Exam['status'] = 'collecting';
      let failCiphertextQuery = true;

      const mockClient = {
        from(table: string) {
          let selectedCols = '';
          let hasProfileFilter = false;

          const builder = {
            select(cols: string) {
              selectedCols = cols;
              queriedSelects.push(`${table}:${cols}`);
              return builder;
            },
            eq(col: string) {
              if (col === 'profile_id') {
                hasProfileFilter = true;
              }
              return builder;
            },
            maybeSingle() {
              if (table === 'exams') {
                return Promise.resolve({
                  data: { ...sealedExam, status: examStatus },
                  error: null,
                });
              }
              if (table === 'exam_participants' && hasProfileFilter) {
                return Promise.resolve({ data: null, error: null });
              }
              return Promise.resolve({ data: null, error: null });
            },
            single() {
              if (table === 'exams' && selectedCols.includes('ciphertext_b64')) {
                if (failCiphertextQuery) {
                  return Promise.resolve({ data: null, error: { message: 'ciphertext db error' } });
                }
                return Promise.resolve({
                  data: {
                    ciphertext_b64: 'ZW5jcnlwdGVkX3BhcGVy',
                    ciphertext_sha256: sealedExam.ciphertext_sha256,
                    merkle_root: sealedExam.merkle_root,
                    num_questions: 20,
                    timelock_mode: 'beacon',
                    drand_chain_hash: null,
                    drand_round: null,
                    tlock_ct: null,
                  },
                  error: null,
                });
              }
              return Promise.resolve({ data: null, error: null });
            },
          };
          return builder;
        },
      } as unknown as SupabaseClient;

      const localApp = createApp({
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: createSupabaseExamAdapter(mockClient),
      });

      const forbiddenRes = await request(localApp)
        .get(`/api/v1/exams/${examId}/ciphertext`)
        .set('Authorization', 'Bearer valid-outsider');
      expect(forbiddenRes.status).toBe(403);
      expect(queriedSelects.some((q) => q.includes('ciphertext_b64'))).toBe(false);

      queriedSelects.length = 0;
      const preSealRes = await request(localApp)
        .get(`/api/v1/exams/${examId}/ciphertext`)
        .set('Authorization', 'Bearer valid-enrolled');
      expect(preSealRes.status).toBe(409);
      expect(queriedSelects.some((q) => q.includes('ciphertext_b64'))).toBe(false);

      examStatus = 'sealed';
      queriedSelects.length = 0;
      const dbErrRes = await request(localApp)
        .get(`/api/v1/exams/${examId}/ciphertext`)
        .set('Authorization', 'Bearer valid-enrolled');
      expect(dbErrRes.status).toBe(500);
      expect(dbErrRes.body.error.code).toBe('INTERNAL');

      failCiphertextQuery = false;
      const okRes = await request(localApp)
        .get(`/api/v1/exams/${examId}/ciphertext`)
        .set('Authorization', 'Bearer valid-enrolled');
      expect(okRes.status).toBe(200);
      expect(okRes.body.data.ciphertext_b64).toBe('ZW5jcnlwdGVkX3BhcGVy');
    });
  });

  describe('GET /api/v1/exams/:id/my-share (Route #14)', () => {
    const examId = '11111111-1111-4111-8111-111111111111';
    const collectingExamId = '22222222-2222-4222-8222-222222222222';
    const missingExamId = '33333333-3333-4333-8333-333333333333';

    const custodian1: Profile = {
      id: '00000000-0000-4000-8000-000000000003',
      role: 'custodian',
      display_name: 'Custodian One',
      sign_pub: 'c2lnbl9jMQ==',
      box_pub: 'Ym94X2Mx',
      centre_code: null,
      city: null,
      lat: null,
      lng: null,
      telegram_linked: false,
    };
    const custodian2: Profile = {
      id: '00000000-0000-4000-8000-000000000004',
      role: 'custodian',
      display_name: 'Custodian Two',
      sign_pub: 'c2lnbl9jMg==',
      box_pub: 'Ym94X2My',
      centre_code: null,
      city: null,
      lat: null,
      lng: null,
      telegram_linked: false,
    };

    const enrolledProfiles: Record<string, Profile> = {
      [sampleProfile.id]: sampleProfile,
      [custodian1.id]: custodian1,
      [custodian2.id]: custodian2,
    };

    const sealedExam: Exam = {
      id: examId,
      title: 'Sealed Exam',
      status: 'sealed',
      timelock_mode: 'beacon',
      threshold_k: 2,
      total_n: 2,
      release_at: '2026-12-25T18:00:00.000Z',
      assembler_id: sampleProfile.id,
      num_questions: 20,
      merkle_root: 'ab'.repeat(32),
      ciphertext_sha256: 'cd'.repeat(32),
      drand_round: null,
      sealed_at: '2026-12-25T12:00:00.000Z',
      closed_at: null,
      created_at: '2026-12-25T10:00:00.000Z',
    };

    const sampleShare: MyShareResponse = {
      envelope: {
        from_pub: sampleProfile.box_pub,
        nonce: 'bm9uY2U=',
        ct: 'd3JhcHBlZF9zaGFyZQ==',
      },
      share_sha256: 'ef'.repeat(32),
      claimed_at: null,
    };

    it('enforces auth, custodian-only, participant membership, UUID, 404, 409 pre-seal, and redacts extra columns', async () => {
      const queriedTables: string[] = [];
      let failShareQuery = false;
      let missingShare = false;

      const mockClient = {
        from(table: string) {
          queriedTables.push(table);
          let targetId = '';
          let profileFilter = '';

          const builder = {
            select() {
              return builder;
            },
            eq(col: string, val: string) {
              if (col === 'id' || col === 'exam_id') {
                targetId = val;
              }
              if (col === 'profile_id') {
                profileFilter = val;
              }
              return builder;
            },
            maybeSingle() {
              if (table === 'exams') {
                if (targetId === examId) {
                  return Promise.resolve({ data: sealedExam, error: null });
                }
                if (targetId === collectingExamId) {
                  return Promise.resolve({
                    data: { ...sealedExam, id: collectingExamId, status: 'collecting' },
                    error: null,
                  });
                }
                return Promise.resolve({ data: null, error: null });
              }
              if (table === 'exam_participants') {
                if (profileFilter === custodian1.id) {
                  return Promise.resolve({ data: { role: 'custodian' }, error: null });
                }
                return Promise.resolve({ data: null, error: null });
              }
              if (table === 'share_envelopes') {
                if (failShareQuery) {
                  return Promise.resolve({ data: null, error: { message: 'share db error' } });
                }
                if (missingShare) {
                  return Promise.resolve({ data: null, error: null });
                }
                return Promise.resolve({
                  data: {
                    ...sampleShare,
                    exam_id: examId,
                    custodian_id: custodian1.id,
                  },
                  error: null,
                });
              }
              return Promise.resolve({ data: null, error: null });
            },
          };
          return builder;
        },
      } as unknown as SupabaseClient;

      const localApp = createApp({
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: createSupabaseExamAdapter(mockClient),
      });

      const unauth = await request(localApp).get(`/api/v1/exams/${examId}/my-share`);
      expect(unauth.status).toBe(401);
      expect(unauth.body.error.code).toBe('UNAUTHENTICATED');

      const unenrolled = await request(localApp)
        .get(`/api/v1/exams/${examId}/my-share`)
        .set('Authorization', 'Bearer valid-unenrolled');
      expect(unenrolled.status).toBe(403);
      expect(unenrolled.body.error.code).toBe('FORBIDDEN');

      queriedTables.length = 0;
      const nonCustodian = await request(localApp)
        .get(`/api/v1/exams/${examId}/my-share`)
        .set('Authorization', 'Bearer valid-enrolled');
      expect(nonCustodian.status).toBe(403);
      expect(queriedTables).toEqual([]);

      queriedTables.length = 0;
      const nonParticipantCustodian = await request(localApp)
        .get(`/api/v1/exams/${examId}/my-share`)
        .set('Authorization', 'Bearer valid-custodian-2');
      expect(nonParticipantCustodian.status).toBe(403);
      expect(queriedTables).toEqual(['exams', 'exam_participants']);

      const invalidId = await request(localApp)
        .get('/api/v1/exams/not-a-uuid/my-share')
        .set('Authorization', 'Bearer valid-custodian-1');
      expect(invalidId.status).toBe(422);
      expect(invalidId.body.error.code).toBe('VALIDATION');

      const missing = await request(localApp)
        .get(`/api/v1/exams/${missingExamId}/my-share`)
        .set('Authorization', 'Bearer valid-custodian-1');
      expect(missing.status).toBe(404);
      expect(missing.body.error.code).toBe('NOT_FOUND');

      queriedTables.length = 0;
      const preSeal = await request(localApp)
        .get(`/api/v1/exams/${collectingExamId}/my-share`)
        .set('Authorization', 'Bearer valid-custodian-1');
      expect(preSeal.status).toBe(409);
      expect(preSeal.body.error.code).toBe('CONFLICT');
      expect(queriedTables).toEqual(['exams', 'exam_participants']);

      failShareQuery = true;
      const dbErr = await request(localApp)
        .get(`/api/v1/exams/${examId}/my-share`)
        .set('Authorization', 'Bearer valid-custodian-1');
      expect(dbErr.status).toBe(500);
      expect(dbErr.body.error.code).toBe('INTERNAL');

      failShareQuery = false;
      missingShare = true;
      const notFoundShare = await request(localApp)
        .get(`/api/v1/exams/${examId}/my-share`)
        .set('Authorization', 'Bearer valid-custodian-1');
      expect(notFoundShare.status).toBe(404);
      expect(notFoundShare.body.error.code).toBe('NOT_FOUND');

      missingShare = false;
      const okRes = await request(localApp)
        .get(`/api/v1/exams/${examId}/my-share`)
        .set('Authorization', 'Bearer valid-custodian-1');
      expect(okRes.status).toBe(200);
      expect(okRes.body).toEqual({
        ok: true,
        data: sampleShare,
      });
      expect(okRes.body.data).not.toHaveProperty('exam_id');
      expect(okRes.body.data).not.toHaveProperty('custodian_id');
    });
  });

  describe('GET /api/v1/exams/:id/releases/mine (Route #19)', () => {
    const examId = '11111111-1111-4111-8111-111111111111';
    const missingExamId = '33333333-3333-4333-8333-333333333333';

    const setterProfile: Profile = {
      id: '00000000-0000-4000-8000-000000000002',
      role: 'setter',
      display_name: 'Setter Alpha',
      sign_pub: 'c2lnbl9zZXR0ZXI=',
      box_pub: 'Ym94X3NldHRlcg==',
      centre_code: null,
      city: null,
      lat: null,
      lng: null,
      telegram_linked: false,
    };
    const custodian1: Profile = {
      id: '00000000-0000-4000-8000-000000000003',
      role: 'custodian',
      display_name: 'Custodian One',
      sign_pub: 'c2lnbl9jMQ==',
      box_pub: 'Ym94X2Mx',
      centre_code: null,
      city: null,
      lat: null,
      lng: null,
      telegram_linked: false,
    };
    const custodian2: Profile = {
      id: '00000000-0000-4000-8000-000000000004',
      role: 'custodian',
      display_name: 'Custodian Two',
      sign_pub: 'c2lnbl9jMg==',
      box_pub: 'Ym94X2My',
      centre_code: null,
      city: null,
      lat: null,
      lng: null,
      telegram_linked: false,
    };
    const centreProfile: Profile = {
      id: '00000000-0000-4000-8000-000000000005',
      role: 'centre',
      display_name: 'Centre East',
      sign_pub: 'c2lnbl9jdHI=',
      box_pub: 'Ym94X2N0cg==',
      centre_code: 'CTR-E1',
      city: 'Kolkata',
      lat: 22.5726,
      lng: 88.3639,
      telegram_linked: false,
    };
    const otherAuthorityProfile: Profile = {
      id: '00000000-0000-4000-8000-000000000007',
      role: 'authority',
      display_name: 'Other Authority',
      sign_pub: 'c2lnbl9hdXRoMg==',
      box_pub: 'Ym94X2F1dGgy',
      centre_code: null,
      city: null,
      lat: null,
      lng: null,
      telegram_linked: false,
    };

    const enrolledProfiles: Record<string, Profile> = {
      [sampleProfile.id]: sampleProfile,
      [setterProfile.id]: setterProfile,
      [custodian1.id]: custodian1,
      [custodian2.id]: custodian2,
      [centreProfile.id]: centreProfile,
      [otherAuthorityProfile.id]: otherAuthorityProfile,
    };

    const releasedExam: Exam = {
      id: examId,
      title: 'Released Exam',
      status: 'released',
      timelock_mode: 'beacon',
      threshold_k: 2,
      total_n: 3,
      release_at: '2026-12-25T18:00:00.000Z',
      assembler_id: sampleProfile.id,
      num_questions: 20,
      merkle_root: 'ab'.repeat(32),
      ciphertext_sha256: 'cd'.repeat(32),
      drand_round: null,
      sealed_at: '2026-12-25T12:00:00.000Z',
      closed_at: null,
      created_at: '2026-12-25T10:00:00.000Z',
    };

    const centreEnv1 = {
      from_pub: custodian1.box_pub,
      nonce: 'bm9uY2Ux',
      ct: 'Q0VOVFJFX0VOVl8x',
    };
    const authorityEnv1 = {
      from_pub: custodian1.box_pub,
      nonce: 'bm9uY2Uy',
      ct: 'QVVUSE9SSVRZX0VOVl8x',
    };
    const otherCentreEnv2 = {
      from_pub: custodian2.box_pub,
      nonce: 'bm9uY2Uz',
      ct: 'U0VDUkVUX09USEVSX0VOdg==',
    };

    it('enforces role/membership auth, query ordering, recipient filtering, redaction, and DB errors', async () => {
      const queriedTables: string[] = [];
      const releasesSelects: string[] = [];
      let failMembership = false;
      let failReleases = false;

      const mockClient = {
        from(table: string) {
          queriedTables.push(table);
          let targetId = '';
          let profileFilter = '';

          const builder = {
            select(cols: string) {
              if (table === 'releases') {
                releasesSelects.push(cols);
              }
              return builder;
            },
            eq(col: string, val: string) {
              if (col === 'id' || col === 'exam_id') {
                targetId = val;
              }
              if (col === 'profile_id') {
                profileFilter = val;
              }
              return builder;
            },
            maybeSingle() {
              if (table === 'exams') {
                return Promise.resolve({
                  data: targetId === examId ? releasedExam : null,
                  error: null,
                });
              }
              if (table === 'exam_participants') {
                if (failMembership) {
                  return Promise.resolve({ data: null, error: { message: 'membership error' } });
                }
                if (profileFilter === centreProfile.id) {
                  return Promise.resolve({ data: { role: 'centre' }, error: null });
                }
                return Promise.resolve({ data: null, error: null });
              }
              return Promise.resolve({ data: null, error: null });
            },
            then(
              onFulfilled: (value: { data: unknown; error: unknown }) => unknown,
              onRejected?: (reason: unknown) => unknown
            ) {
              if (table === 'releases' && failReleases) {
                return Promise.resolve({ data: null, error: { message: 'releases db error' } }).then(
                  onFulfilled,
                  onRejected
                );
              }
              const rows = [
                {
                  custodian_id: custodian1.id,
                  share_sha256: '11'.repeat(32),
                  signature: 'SECRET_RELEASE_SIG_1',
                  envelopes: [
                    { recipient_id: centreProfile.id, envelope: centreEnv1 },
                    { recipient_id: sampleProfile.id, envelope: authorityEnv1 },
                  ],
                },
                {
                  custodian_id: custodian2.id,
                  share_sha256: '22'.repeat(32),
                  signature: 'SECRET_RELEASE_SIG_2',
                  envelopes: [{ recipient_id: '00000000-0000-4000-8000-000000000088', envelope: otherCentreEnv2 }],
                },
              ];
              return Promise.resolve({ data: rows, error: null }).then(onFulfilled, onRejected);
            },
          };
          return builder;
        },
      } as unknown as SupabaseClient;

      const localApp = createApp({
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: createSupabaseExamAdapter(mockClient),
      });

      const unauth = await request(localApp).get(`/api/v1/exams/${examId}/releases/mine`);
      expect(unauth.status).toBe(401);
      expect(unauth.body.error.code).toBe('UNAUTHENTICATED');

      const unenrolled = await request(localApp)
        .get(`/api/v1/exams/${examId}/releases/mine`)
        .set('Authorization', 'Bearer valid-unenrolled');
      expect(unenrolled.status).toBe(403);
      expect(unenrolled.body.error.code).toBe('FORBIDDEN');

      queriedTables.length = 0;
      const setterRes = await request(localApp)
        .get(`/api/v1/exams/${examId}/releases/mine`)
        .set('Authorization', 'Bearer valid-setter');
      expect(setterRes.status).toBe(403);
      expect(queriedTables).toEqual([]);

      queriedTables.length = 0;
      const custodianRes = await request(localApp)
        .get(`/api/v1/exams/${examId}/releases/mine`)
        .set('Authorization', 'Bearer valid-custodian-1');
      expect(custodianRes.status).toBe(403);
      expect(queriedTables).toEqual([]);

      const invalidId = await request(localApp)
        .get('/api/v1/exams/not-a-uuid/releases/mine')
        .set('Authorization', 'Bearer valid-centre');
      expect(invalidId.status).toBe(422);
      expect(invalidId.body.error.code).toBe('VALIDATION');

      const missing = await request(localApp)
        .get(`/api/v1/exams/${missingExamId}/releases/mine`)
        .set('Authorization', 'Bearer valid-centre');
      expect(missing.status).toBe(404);
      expect(missing.body.error.code).toBe('NOT_FOUND');

      queriedTables.length = 0;
      const nonParticipantAuth = await request(localApp)
        .get(`/api/v1/exams/${examId}/releases/mine`)
        .set('Authorization', 'Bearer valid-other-authority');
      expect(nonParticipantAuth.status).toBe(403);
      expect(queriedTables).toEqual(['exams', 'exam_participants']);

      failMembership = true;
      queriedTables.length = 0;
      const membershipErr = await request(localApp)
        .get(`/api/v1/exams/${examId}/releases/mine`)
        .set('Authorization', 'Bearer valid-centre');
      expect(membershipErr.status).toBe(500);
      expect(membershipErr.body.error.code).toBe('INTERNAL');
      expect(queriedTables).toEqual(['exams', 'exam_participants']);

      failMembership = false;
      failReleases = true;
      const releasesErr = await request(localApp)
        .get(`/api/v1/exams/${examId}/releases/mine`)
        .set('Authorization', 'Bearer valid-centre');
      expect(releasesErr.status).toBe(500);
      expect(releasesErr.body.error.code).toBe('INTERNAL');

      failReleases = false;
      releasesSelects.length = 0;
      const centreOk = await request(localApp)
        .get(`/api/v1/exams/${examId}/releases/mine`)
        .set('Authorization', 'Bearer valid-centre');
      expect(centreOk.status).toBe(200);
      expect(releasesSelects).toEqual(['custodian_id, share_sha256, envelopes']);
      expect(centreOk.body).toEqual({
        ok: true,
        data: {
          k: 2,
          released_count: 2,
          items: [
            {
              custodian_id: custodian1.id,
              envelope: centreEnv1,
              share_sha256: '11'.repeat(32),
            },
          ],
        },
      });
      expect(centreOk.text).not.toContain('QVVUSE9SSVRZX0VOVl8x');
      expect(centreOk.text).not.toContain('U0VDUkVUX09USEVSX0VOdg==');
      expect(centreOk.text).not.toContain('SECRET_RELEASE_SIG_1');
      expect(centreOk.text).not.toContain('SECRET_RELEASE_SIG_2');

      const authorityOk = await request(localApp)
        .get(`/api/v1/exams/${examId}/releases/mine`)
        .set('Authorization', 'Bearer valid-enrolled');
      expect(authorityOk.status).toBe(200);
      expect(authorityOk.body).toEqual({
        ok: true,
        data: {
          k: 2,
          released_count: 2,
          items: [
            {
              custodian_id: custodian1.id,
              envelope: authorityEnv1,
              share_sha256: '11'.repeat(32),
            },
          ],
        },
      });
    });
  });

  describe('GET /api/v1/exams/:id/runs (Route #22)', () => {
    const examId = '11111111-1111-4111-8111-111111111111';
    const setterProfile: Profile = {
      id: '00000000-0000-4000-8000-000000000002',
      role: 'setter',
      display_name: 'Setter One',
      sign_pub: 'c2V0dGVyX3NpZ24=',
      box_pub: 'c2V0dGVyX2JveA==',
      centre_code: null,
      city: null,
      lat: null,
      lng: null,
      telegram_chat_id: null,
    };
    const custodianProfile: Profile = {
      id: '00000000-0000-4000-8000-000000000003',
      role: 'custodian',
      display_name: 'Custodian One',
      sign_pub: 'Y3VzdF9zaWdu',
      box_pub: 'Y3VzdF9ib3g=',
      centre_code: null,
      city: null,
      lat: null,
      lng: null,
      telegram_chat_id: null,
    };
    const centre1Profile: Profile = {
      id: '00000000-0000-4000-8000-000000000004',
      role: 'centre',
      display_name: 'Centre North',
      sign_pub: 'Y2VudHJlMV9zaWdu',
      box_pub: 'Y2VudHJlMV9ib3g=',
      centre_code: 'BLR-01',
      city: 'Bengaluru',
      lat: 12.9716,
      lng: 77.5946,
      telegram_chat_id: null,
    };
    const centre2Profile: Profile = {
      id: '00000000-0000-4000-8000-000000000005',
      role: 'centre',
      display_name: 'Centre South',
      sign_pub: 'Y2VudHJlMl9zaWdu',
      box_pub: 'Y2VudHJlMl9ib3g=',
      centre_code: 'DEL-02',
      city: 'Delhi',
      lat: 28.6139,
      lng: 77.209,
      telegram_chat_id: null,
    };
    const outsiderCentre: Profile = {
      id: '00000000-0000-4000-8000-000000000006',
      role: 'centre',
      display_name: 'Outsider Centre',
      sign_pub: 'b3V0X3NpZ24=',
      box_pub: 'b3V0X2JveA==',
      centre_code: 'MUM-99',
      city: 'Mumbai',
      lat: 19.076,
      lng: 72.8777,
      telegram_chat_id: null,
    };

    const enrolledProfiles: Record<string, Profile> = {
      'authority-token': sampleProfile,
      'setter-token': setterProfile,
      'custodian-token': custodianProfile,
      'centre1-token': centre1Profile,
      'centre2-token': centre2Profile,
      'outsider-token': outsiderCentre,
    };

    const baseExam: Exam = {
      id: examId,
      title: 'Physics Midterm',
      status: 'released',
      timelock_mode: 'beacon',
      threshold_k: 2,
      total_n: 3,
      release_at: '2026-12-30T10:00:00.000Z',
      assembler_id: sampleProfile.id,
      num_questions: 10,
      merkle_root: 'ab'.repeat(32),
      ciphertext_sha256: 'cd'.repeat(32),
      drand_round: null,
      sealed_at: '2026-12-25T09:00:00.000Z',
      closed_at: null,
      created_at: '2026-12-24T09:00:00.000Z',
    };

    function makeAuthAdapter(profiles: Record<string, Profile>): ApiAuthAdapter {
      return {
        async getUserIdFromToken(token: string) {
          if (token === 'unenrolled-token') return '00000000-0000-4000-8000-000000000099';
          return profiles[token]?.id ?? null;
        },
        async getProfileById(userId: string) {
          return Object.values(profiles).find((p) => p.id === userId) ?? null;
        },
        async listProfiles() {
          return Object.values(profiles);
        },
        async createProfile() {
          throw new Error('not used');
        },
      };
    }

    interface PrintRunRow {
      id: string;
      exam_id: string;
      centre_id: string;
      run_no: number;
      auth_token: string;
      status: 'reserved' | 'issued';
      offline: boolean;
      created_at: string;
      issued_at: string | null;
      profiles: { centre_code: string | null };
    }

    function makeRunsSupabaseStub(options: {
      exam: Exam | null;
      participants: Array<{ profile_id: string; role: Role }>;
      printRuns: PrintRunRow[];
      runsError?: boolean;
    }) {
      const queries: string[] = [];
      const printRunFilters: Array<{ field: string; value: unknown }> = [];
      const printRunOrders: Array<{ field: string; ascending: boolean }> = [];
      let selectedColumns: string | null = null;

      const client = {
        from(table: string) {
          queries.push(table);
          const filters: Array<{ field: string; value: unknown }> = [];
          const orders: Array<{ field: string; ascending: boolean }> = [];

          const builder = {
            select(columns?: string) {
              if (table === 'print_runs') {
                selectedColumns = columns ?? null;
              }
              return builder;
            },
            eq(field: string, value: unknown) {
              filters.push({ field, value });
              if (table === 'print_runs') {
                printRunFilters.push({ field, value });
              }
              return builder;
            },
            order(field: string, opts?: { ascending?: boolean }) {
              const ascending = opts?.ascending ?? true;
              orders.push({ field, ascending });
              if (table === 'print_runs') {
                printRunOrders.push({ field, ascending });
              }
              return builder;
            },
            async maybeSingle() {
              if (table === 'exams') {
                const idFilter = filters.find((f) => f.field === 'id')?.value;
                if (!options.exam || options.exam.id !== idFilter) {
                  return { data: null, error: null };
                }
                return { data: options.exam, error: null };
              }
              if (table === 'exam_participants') {
                const examFilter = filters.find((f) => f.field === 'exam_id')?.value;
                const profileFilter = filters.find((f) => f.field === 'profile_id')?.value;
                if (!options.exam || options.exam.id !== examFilter) {
                  return { data: null, error: null };
                }
                const match = options.participants.find((p) => p.profile_id === profileFilter);
                return { data: match ? { role: match.role } : null, error: null };
              }
              return { data: null, error: null };
            },
            then(
              resolve: (val: { data: unknown; error: { message: string } | null }) => void
            ) {
              if (table === 'print_runs') {
                if (options.runsError) {
                  resolve({ data: null, error: { message: 'db error' } });
                  return;
                }
                const examFilter = filters.find((f) => f.field === 'exam_id')?.value;
                const centreFilter = filters.find((f) => f.field === 'centre_id')?.value;
                const filtered = options.printRuns.filter(
                  (r) =>
                    r.exam_id === examFilter &&
                    (centreFilter === undefined || r.centre_id === centreFilter)
                );
                const sorted = [...filtered];
                for (const o of orders) {
                  if (o.field === 'run_no') {
                    sorted.sort((a, b) => (o.ascending ? a.run_no - b.run_no : b.run_no - a.run_no));
                  }
                }
                const projected = sorted.map((r) => ({
                  exam_id: r.exam_id,
                  centre_id: r.centre_id,
                  run_no: r.run_no,
                  status: r.status,
                  offline: r.offline,
                  created_at: r.created_at,
                  profiles: r.profiles,
                }));
                resolve({ data: projected, error: null });
                return;
              }
              resolve({ data: [], error: null });
            },
          };
          return builder;
        },
      };

      return {
        client: client as unknown as SupabaseClient,
        queries,
        printRunFilters,
        printRunOrders,
        getSelectedColumns: () => selectedColumns,
      };
    }

    const sampleRuns: PrintRunRow[] = [
      {
        id: '90000000-0000-4000-8000-000000000001',
        exam_id: examId,
        centre_id: centre1Profile.id,
        run_no: 1,
        auth_token: 'SECRETTOKENONE11',
        status: 'issued',
        offline: false,
        created_at: '2026-12-25T10:01:00.000Z',
        issued_at: '2026-12-25T10:01:00.000Z',
        profiles: { centre_code: 'BLR-01' },
      },
      {
        id: '90000000-0000-4000-8000-000000000002',
        exam_id: examId,
        centre_id: centre1Profile.id,
        run_no: 2,
        auth_token: 'SECRETTOKENTWO22',
        status: 'reserved',
        offline: true,
        created_at: '2026-12-25T09:30:00.000Z',
        issued_at: null,
        profiles: { centre_code: 'BLR-01' },
      },
      {
        id: '90000000-0000-4000-8000-000000000003',
        exam_id: examId,
        centre_id: centre2Profile.id,
        run_no: 1,
        auth_token: 'SECRETTOKENTHR33',
        status: 'issued',
        offline: false,
        created_at: '2026-12-25T10:05:00.000Z',
        issued_at: '2026-12-25T10:05:00.000Z',
        profiles: { centre_code: 'DEL-02' },
      },
    ];

    it('enforces auth, role guard, UUID validation, 404, and participant membership before querying print_runs', async () => {
      const stub = makeRunsSupabaseStub({
        exam: baseExam,
        participants: [
          { profile_id: setterProfile.id, role: 'setter' },
          { profile_id: custodianProfile.id, role: 'custodian' },
          { profile_id: centre1Profile.id, role: 'centre' },
        ],
        printRuns: sampleRuns,
      });

      const localApp = createApp({
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: createSupabaseExamAdapter(stub.client),
      });

      const unauth = await request(localApp).get(`/api/v1/exams/${examId}/runs`);
      expect(unauth.status).toBe(401);
      expect(unauth.body.error.code).toBe('UNAUTHENTICATED');

      const unenrolled = await request(localApp)
        .get(`/api/v1/exams/${examId}/runs`)
        .set('Authorization', 'Bearer unenrolled-token');
      expect(unenrolled.status).toBe(403);
      expect(unenrolled.body.error.code).toBe('FORBIDDEN');

      const setterRes = await request(localApp)
        .get(`/api/v1/exams/${examId}/runs`)
        .set('Authorization', 'Bearer setter-token');
      expect(setterRes.status).toBe(403);
      expect(setterRes.body.error.code).toBe('FORBIDDEN');

      const custodianRes = await request(localApp)
        .get(`/api/v1/exams/${examId}/runs`)
        .set('Authorization', 'Bearer custodian-token');
      expect(custodianRes.status).toBe(403);
      expect(custodianRes.body.error.code).toBe('FORBIDDEN');

      const invalidId = await request(localApp)
        .get('/api/v1/exams/not-a-uuid/runs')
        .set('Authorization', 'Bearer authority-token');
      expect(invalidId.status).toBe(422);
      expect(invalidId.body.error.code).toBe('VALIDATION');

      expect(stub.queries).toEqual([]);

      const outsiderRes = await request(localApp)
        .get(`/api/v1/exams/${examId}/runs`)
        .set('Authorization', 'Bearer outsider-token');
      expect(outsiderRes.status).toBe(403);
      expect(outsiderRes.body.error.code).toBe('FORBIDDEN');
      expect(stub.queries).toEqual(['exams', 'exam_participants']);

      const missingStub = makeRunsSupabaseStub({
        exam: null,
        participants: [],
        printRuns: [],
      });
      const missingApp = createApp({
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: createSupabaseExamAdapter(missingStub.client),
      });
      const missingRes = await request(missingApp)
        .get(`/api/v1/exams/${examId}/runs`)
        .set('Authorization', 'Bearer authority-token');
      expect(missingRes.status).toBe(404);
      expect(missingRes.body.error.code).toBe('NOT_FOUND');
      expect(missingStub.queries).toEqual(['exams']);
    });

    it('returns all runs for authority and only own runs for centre, excluding auth_token and internal fields', async () => {
      const stub = makeRunsSupabaseStub({
        exam: baseExam,
        participants: [
          { profile_id: centre1Profile.id, role: 'centre' },
          { profile_id: centre2Profile.id, role: 'centre' },
        ],
        printRuns: sampleRuns,
      });

      const localApp = createApp({
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: createSupabaseExamAdapter(stub.client),
      });

      const authRes = await request(localApp)
        .get(`/api/v1/exams/${examId}/runs`)
        .set('Authorization', 'Bearer authority-token');
      expect(authRes.status).toBe(200);
      expect(authRes.body.ok).toBe(true);
      expect(authRes.body.data).toHaveLength(3);
      for (const item of authRes.body.data) {
        expect(() => runSchema.parse(item)).not.toThrow();
        expect(item).not.toHaveProperty('auth_token');
        expect(item).not.toHaveProperty('id');
        expect(item).not.toHaveProperty('issued_at');
      }
      expect(stub.getSelectedColumns()).toBe(
        'exam_id, centre_id, run_no, status, offline, created_at, profiles(centre_code)'
      );
      expect(stub.printRunFilters).toEqual([{ field: 'exam_id', value: examId }]);

      const centreRes = await request(localApp)
        .get(`/api/v1/exams/${examId}/runs`)
        .set('Authorization', 'Bearer centre1-token');
      expect(centreRes.status).toBe(200);
      expect(centreRes.body.ok).toBe(true);
      expect(centreRes.body.data).toEqual([
        {
          exam_id: examId,
          centre_id: centre1Profile.id,
          centre_code: 'BLR-01',
          run_no: 1,
          status: 'issued',
          offline: false,
          created_at: '2026-12-25T10:01:00.000Z',
        },
        {
          exam_id: examId,
          centre_id: centre1Profile.id,
          centre_code: 'BLR-01',
          run_no: 2,
          status: 'reserved',
          offline: true,
          created_at: '2026-12-25T09:30:00.000Z',
        },
      ]);
      expect(stub.printRunFilters).toEqual([
        { field: 'exam_id', value: examId },
        { field: 'exam_id', value: examId },
        { field: 'centre_id', value: centre1Profile.id },
      ]);
    });

    it('orders print_runs by run_no ascending for both authority and centre callers', async () => {
      const unorderedRuns: PrintRunRow[] = [
        {
          id: '90000000-0000-4000-8000-000000000013',
          exam_id: examId,
          centre_id: centre1Profile.id,
          run_no: 3,
          auth_token: 'SECRETTOKENTHREE',
          status: 'issued',
          offline: false,
          created_at: '2026-12-25T10:03:00.000Z',
          issued_at: '2026-12-25T10:03:00.000Z',
          profiles: { centre_code: 'BLR-01' },
        },
        {
          id: '90000000-0000-4000-8000-000000000012',
          exam_id: examId,
          centre_id: centre2Profile.id,
          run_no: 2,
          auth_token: 'SECRETTOKENTWO22',
          status: 'reserved',
          offline: true,
          created_at: '2026-12-25T10:02:00.000Z',
          issued_at: null,
          profiles: { centre_code: 'DEL-02' },
        },
        {
          id: '90000000-0000-4000-8000-000000000011',
          exam_id: examId,
          centre_id: centre1Profile.id,
          run_no: 1,
          auth_token: 'SECRETTOKENONE11',
          status: 'issued',
          offline: false,
          created_at: '2026-12-25T10:01:00.000Z',
          issued_at: '2026-12-25T10:01:00.000Z',
          profiles: { centre_code: 'BLR-01' },
        },
      ];

      const stub = makeRunsSupabaseStub({
        exam: baseExam,
        participants: [
          { profile_id: centre1Profile.id, role: 'centre' },
          { profile_id: centre2Profile.id, role: 'centre' },
        ],
        printRuns: unorderedRuns,
      });

      const localApp = createApp({
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: createSupabaseExamAdapter(stub.client),
      });

      const authRes = await request(localApp)
        .get(`/api/v1/exams/${examId}/runs`)
        .set('Authorization', 'Bearer authority-token');
      expect(authRes.status).toBe(200);
      expect(authRes.body.data.map((r: { run_no: number }) => r.run_no)).toEqual([1, 2, 3]);

      const centreRes = await request(localApp)
        .get(`/api/v1/exams/${examId}/runs`)
        .set('Authorization', 'Bearer centre1-token');
      expect(centreRes.status).toBe(200);
      expect(centreRes.body.data.map((r: { run_no: number }) => r.run_no)).toEqual([1, 3]);
      expect(stub.printRunOrders).toEqual([
        { field: 'run_no', ascending: true },
        { field: 'run_no', ascending: true },
      ]);
    });

    it('returns 500 INTERNAL when loading print_runs fails', async () => {
      const stub = makeRunsSupabaseStub({
        exam: baseExam,
        participants: [{ profile_id: centre1Profile.id, role: 'centre' }],
        printRuns: [],
        runsError: true,
      });

      const localApp = createApp({
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: createSupabaseExamAdapter(stub.client),
      });

      const res = await request(localApp)
        .get(`/api/v1/exams/${examId}/runs`)
        .set('Authorization', 'Bearer centre1-token');
      expect(res.status).toBe(500);
      expect(res.body).toEqual({
        ok: false,
        error: {
          code: 'INTERNAL',
          message: 'Failed to load print runs',
        },
      });
    });

    it('rejects with 403 FORBIDDEN before querying print_runs when global profile role and exam participant role disagree', async () => {
      const otherAssemblerExam: Exam = {
        ...baseExam,
        assembler_id: '00000000-0000-4000-8000-000000000088',
      };
      const stub = makeRunsSupabaseStub({
        exam: otherAssemblerExam,
        participants: [{ profile_id: sampleProfile.id, role: 'centre' }],
        printRuns: sampleRuns,
      });

      const localApp = createApp({
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: createSupabaseExamAdapter(stub.client),
      });

      const res = await request(localApp)
        .get(`/api/v1/exams/${examId}/runs`)
        .set('Authorization', 'Bearer authority-token');
      expect(res.status).toBe(403);
      expect(res.body).toEqual({
        ok: false,
        error: {
          code: 'FORBIDDEN',
          message: 'You are not authorized to access this exam',
        },
      });
      expect(stub.queries).toEqual(['exams', 'exam_participants']);
    });
  });

  describe('GET /api/v1/exams/:id/custody (Route #23)', () => {
    const examId = '11111111-1111-4111-8111-111111111111';
    const setterProfile: Profile = {
      id: '00000000-0000-4000-8000-000000000002',
      role: 'setter',
      display_name: 'Setter One',
      sign_pub: 'c2V0dGVyX3NpZ24=',
      box_pub: 'c2V0dGVyX2JveA==',
      centre_code: null,
      city: null,
      lat: null,
      lng: null,
      telegram_chat_id: null,
    };
    const outsiderProfile: Profile = {
      id: '00000000-0000-4000-8000-000000000006',
      role: 'centre',
      display_name: 'Outsider Centre',
      sign_pub: 'b3V0X3NpZ24=',
      box_pub: 'b3V0X2JveA==',
      centre_code: 'MUM-99',
      city: 'Mumbai',
      lat: 19.076,
      lng: 72.8777,
      telegram_chat_id: null,
    };

    const enrolledProfiles: Record<string, Profile> = {
      'authority-token': sampleProfile,
      'setter-token': setterProfile,
      'outsider-token': outsiderProfile,
    };

    const baseExam: Exam = {
      id: examId,
      title: 'Physics Midterm',
      status: 'sealed',
      timelock_mode: 'beacon',
      threshold_k: 2,
      total_n: 3,
      release_at: '2026-12-30T10:00:00.000Z',
      assembler_id: sampleProfile.id,
      num_questions: 10,
      merkle_root: 'ab'.repeat(32),
      ciphertext_sha256: 'cd'.repeat(32),
      drand_round: null,
      sealed_at: '2026-12-25T09:00:00.000Z',
      closed_at: null,
      created_at: '2026-12-24T09:00:00.000Z',
    };

    function makeAuthAdapter(profiles: Record<string, Profile>): ApiAuthAdapter {
      return {
        async getUserIdFromToken(token: string) {
          if (token === 'unenrolled-token') return '00000000-0000-4000-8000-000000000099';
          return profiles[token]?.id ?? null;
        },
        async getProfileById(userId: string) {
          return Object.values(profiles).find((p) => p.id === userId) ?? null;
        },
        async listProfiles() {
          return Object.values(profiles);
        },
        async createProfile() {
          throw new Error('not used');
        },
      };
    }

    type CustodyRowWithExtra = CustodyEntry & { internal_secret?: string };

    function makeCustodySupabaseStub(options: {
      exam: Exam | null;
      participants: Array<{ profile_id: string; role: Role }>;
      entries: CustodyRowWithExtra[];
      custodyError?: boolean;
    }) {
      const queries: string[] = [];
      const custodyOrders: Array<{ field: string; ascending: boolean }> = [];
      let selectedColumns: string | null = null;

      const client = {
        from(table: string) {
          queries.push(table);
          const filters: Array<{ field: string; value: unknown }> = [];
          const orders: Array<{ field: string; ascending: boolean }> = [];

          const builder = {
            select(columns?: string) {
              if (table === 'custody_entries') {
                selectedColumns = columns ?? null;
              }
              return builder;
            },
            eq(field: string, value: unknown) {
              filters.push({ field, value });
              return builder;
            },
            order(field: string, opts?: { ascending?: boolean }) {
              const ascending = opts?.ascending ?? true;
              orders.push({ field, ascending });
              if (table === 'custody_entries') {
                custodyOrders.push({ field, ascending });
              }
              return builder;
            },
            async maybeSingle() {
              if (table === 'exams') {
                const idFilter = filters.find((f) => f.field === 'id')?.value;
                if (!options.exam || options.exam.id !== idFilter) {
                  return { data: null, error: null };
                }
                return { data: options.exam, error: null };
              }
              if (table === 'exam_participants') {
                const examFilter = filters.find((f) => f.field === 'exam_id')?.value;
                const profileFilter = filters.find((f) => f.field === 'profile_id')?.value;
                if (!options.exam || options.exam.id !== examFilter) {
                  return { data: null, error: null };
                }
                const match = options.participants.find((p) => p.profile_id === profileFilter);
                return { data: match ? { role: match.role } : null, error: null };
              }
              return { data: null, error: null };
            },
            then(
              resolve: (val: { data: unknown; error: { message: string } | null }) => void
            ) {
              if (table === 'custody_entries') {
                if (options.custodyError) {
                  resolve({ data: null, error: { message: 'db error' } });
                  return;
                }
                const examFilter = filters.find((f) => f.field === 'exam_id')?.value;
                const filtered = options.entries.filter((e) => e.exam_id === examFilter);
                const sorted = [...filtered];
                for (const o of orders) {
                  if (o.field === 'seq') {
                    sorted.sort((a, b) => (o.ascending ? a.seq - b.seq : b.seq - a.seq));
                  }
                }
                resolve({ data: sorted, error: null });
                return;
              }
              resolve({ data: [], error: null });
            },
          };
          return builder;
        },
      };

      return {
        client: client as unknown as SupabaseClient,
        queries,
        custodyOrders,
        getSelectedColumns: () => selectedColumns,
      };
    }

    const unorderedEntries: CustodyRowWithExtra[] = [
      {
        exam_id: examId,
        seq: 3,
        actor_id: setterProfile.id,
        actor_role: 'setter',
        signer: 'server',
        event_type: 'section_submitted',
        subject_hash: '33'.repeat(32),
        note: 'Section A',
        client_ts: '2026-12-25T09:05:00.000Z',
        nonce: 'aa'.repeat(16),
        signature: 'c2lnMw==',
        prev_hash: '22'.repeat(32),
        entry_hash: '44'.repeat(32),
        created_at: '2026-12-25T09:05:01.000Z',
        internal_secret: 'must-not-leak',
      },
      {
        exam_id: examId,
        seq: 1,
        actor_id: sampleProfile.id,
        actor_role: 'authority',
        signer: 'server',
        event_type: 'exam_created',
        subject_hash: null,
        note: null,
        client_ts: '2026-12-24T09:00:00.000Z',
        nonce: 'bb'.repeat(16),
        signature: 'c2lnMQ==',
        prev_hash: '0'.repeat(64),
        entry_hash: '11'.repeat(32),
        created_at: '2026-12-24T09:00:01.000Z',
        internal_secret: 'must-not-leak',
      },
      {
        exam_id: examId,
        seq: 2,
        actor_id: sampleProfile.id,
        actor_role: 'authority',
        signer: 'server',
        event_type: 'collection_opened',
        subject_hash: null,
        note: 'Opened',
        client_ts: '2026-12-24T09:10:00.000Z',
        nonce: 'cc'.repeat(16),
        signature: 'c2lnMg==',
        prev_hash: '11'.repeat(32),
        entry_hash: '22'.repeat(32),
        created_at: '2026-12-24T09:10:01.000Z',
      },
    ];

    it('enforces auth, enrollment, UUID validation, 404, and membership before querying custody_entries', async () => {
      const stub = makeCustodySupabaseStub({
        exam: baseExam,
        participants: [{ profile_id: setterProfile.id, role: 'setter' }],
        entries: unorderedEntries,
      });

      const localApp = createApp({
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: createSupabaseExamAdapter(stub.client),
      });

      const unauth = await request(localApp).get(`/api/v1/exams/${examId}/custody`);
      expect(unauth.status).toBe(401);
      expect(unauth.body.error.code).toBe('UNAUTHENTICATED');

      const unenrolled = await request(localApp)
        .get(`/api/v1/exams/${examId}/custody`)
        .set('Authorization', 'Bearer unenrolled-token');
      expect(unenrolled.status).toBe(403);
      expect(unenrolled.body.error.code).toBe('FORBIDDEN');

      const invalidId = await request(localApp)
        .get('/api/v1/exams/not-a-uuid/custody')
        .set('Authorization', 'Bearer authority-token');
      expect(invalidId.status).toBe(422);
      expect(invalidId.body.error.code).toBe('VALIDATION');

      expect(stub.queries).toEqual([]);

      const outsiderRes = await request(localApp)
        .get(`/api/v1/exams/${examId}/custody`)
        .set('Authorization', 'Bearer outsider-token');
      expect(outsiderRes.status).toBe(403);
      expect(outsiderRes.body.error.code).toBe('FORBIDDEN');
      expect(stub.queries).toEqual(['exams', 'exam_participants']);

      const missingStub = makeCustodySupabaseStub({
        exam: null,
        participants: [],
        entries: [],
      });
      const missingApp = createApp({
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: createSupabaseExamAdapter(missingStub.client),
      });
      const missingRes = await request(missingApp)
        .get(`/api/v1/exams/${examId}/custody`)
        .set('Authorization', 'Bearer authority-token');
      expect(missingRes.status).toBe(404);
      expect(missingRes.body.error.code).toBe('NOT_FOUND');
      expect(missingStub.queries).toEqual(['exams']);
    });

    it('returns empty entries and 64-zero head_hash when custody log is empty', async () => {
      const stub = makeCustodySupabaseStub({
        exam: baseExam,
        participants: [{ profile_id: setterProfile.id, role: 'setter' }],
        entries: [],
      });

      const localApp = createApp({
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: createSupabaseExamAdapter(stub.client),
      });

      const res = await request(localApp)
        .get(`/api/v1/exams/${examId}/custody`)
        .set('Authorization', 'Bearer setter-token');
      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);
      expect(res.body.data).toEqual({
        entries: [],
        head_hash: '0'.repeat(64),
      });
      expect(() => custodyListResponseSchema.parse(res.body.data)).not.toThrow();
    });

    it('returns entries ordered by seq ascending, sets head_hash to final entry_hash, and strips extra fields', async () => {
      const stub = makeCustodySupabaseStub({
        exam: baseExam,
        participants: [{ profile_id: setterProfile.id, role: 'setter' }],
        entries: unorderedEntries,
      });

      const localApp = createApp({
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: createSupabaseExamAdapter(stub.client),
      });

      const res = await request(localApp)
        .get(`/api/v1/exams/${examId}/custody`)
        .set('Authorization', 'Bearer setter-token');
      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);
      expect(() => custodyListResponseSchema.parse(res.body.data)).not.toThrow();
      expect(res.body.data.entries.map((e: CustodyEntry) => e.seq)).toEqual([1, 2, 3]);
      expect(res.body.data.head_hash).toBe('44'.repeat(32));
      for (const entry of res.body.data.entries) {
        expect(entry).not.toHaveProperty('internal_secret');
      }
      expect(stub.queries).toEqual(['exams', 'exam_participants', 'custody_entries']);
      expect(stub.custodyOrders).toEqual([{ field: 'seq', ascending: true }]);
      expect(stub.getSelectedColumns()).toBe(
        'exam_id, seq, actor_id, actor_role, signer, event_type, subject_hash, note, client_ts, nonce, signature, prev_hash, entry_hash, created_at'
      );
    });

    it('returns 500 INTERNAL when loading custody_entries fails', async () => {
      const stub = makeCustodySupabaseStub({
        exam: baseExam,
        participants: [{ profile_id: setterProfile.id, role: 'setter' }],
        entries: [],
        custodyError: true,
      });

      const localApp = createApp({
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: createSupabaseExamAdapter(stub.client),
      });

      const res = await request(localApp)
        .get(`/api/v1/exams/${examId}/custody`)
        .set('Authorization', 'Bearer authority-token');
      expect(res.status).toBe(500);
      expect(res.body).toEqual({
        ok: false,
        error: {
          code: 'INTERNAL',
          message: 'Failed to load custody log',
        },
      });
    });
  });

  describe('GET /api/v1/public/exams/:id/commitment (Route #31)', () => {
    const examId = '11111111-1111-4111-8111-111111111111';

    type PublicExamDbRow = {
      id: string;
      title: string;
      status: Exam['status'];
      merkle_root: string | null;
      ciphertext_sha256: string | null;
      sealed_at: string | null;
      release_at: string;
      closed_at: string | null;
      reveal_json?: unknown;
      ciphertext_b64?: string;
      fp_master_b64?: string;
    };

    function makeCommitmentSupabaseStub(options: {
      row: PublicExamDbRow | null;
      dbError?: boolean;
    }) {
      const queries: string[] = [];
      let selectedColumns: string | null = null;

      const client = {
        from(table: string) {
          queries.push(table);
          const filters: Array<{ field: string; value: unknown }> = [];

          const builder = {
            select(columns?: string) {
              if (table === 'exams') {
                selectedColumns = columns ?? null;
              }
              return builder;
            },
            eq(field: string, value: unknown) {
              filters.push({ field, value });
              return builder;
            },
            async maybeSingle() {
              if (options.dbError) {
                return { data: null, error: { message: 'db error' } };
              }
              if (table === 'exams') {
                const idFilter = filters.find((f) => f.field === 'id')?.value;
                if (!options.row || options.row.id !== idFilter) {
                  return { data: null, error: null };
                }
                return { data: options.row, error: null };
              }
              return { data: null, error: null };
            },
          };
          return builder;
        },
      };

      return {
        client: client as unknown as SupabaseClient,
        queries,
        getSelectedColumns: () => selectedColumns,
      };
    }

    it('validates UUID before querying and returns 404 for missing exam without auth', async () => {
      const stub = makeCommitmentSupabaseStub({ row: null });
      const localApp = createApp({
        examAdapter: createSupabaseExamAdapter(stub.client),
      });

      const invalidRes = await request(localApp).get('/api/v1/public/exams/not-a-uuid/commitment');
      expect(invalidRes.status).toBe(422);
      expect(invalidRes.body.error.code).toBe('VALIDATION');
      expect(stub.queries).toEqual([]);

      const missingRes = await request(localApp).get(`/api/v1/public/exams/${examId}/commitment`);
      expect(missingRes.status).toBe(404);
      expect(missingRes.body.error.code).toBe('NOT_FOUND');
      expect(stub.queries).toEqual(['exams']);
    });

    it('returns revealed=false for non-closed exams and strips private fields without auth', async () => {
      const stub = makeCommitmentSupabaseStub({
        row: {
          id: examId,
          title: 'Physics Midterm',
          status: 'sealed',
          merkle_root: 'ab'.repeat(32),
          ciphertext_sha256: 'cd'.repeat(32),
          sealed_at: '2026-12-25T09:00:00.000Z',
          release_at: '2026-12-30T10:00:00.000Z',
          closed_at: null,
          reveal_json: { secret: true },
          ciphertext_b64: 'c2VjcmV0X2N0',
          fp_master_b64: 'c2VjcmV0X2Zw',
        },
      });
      const localApp = createApp({
        examAdapter: createSupabaseExamAdapter(stub.client),
      });

      const res = await request(localApp).get(`/api/v1/public/exams/${examId}/commitment`);
      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);
      expect(res.body.data).toEqual({
        exam_id: examId,
        title: 'Physics Midterm',
        status: 'sealed',
        merkle_root: 'ab'.repeat(32),
        ciphertext_sha256: 'cd'.repeat(32),
        sealed_at: '2026-12-25T09:00:00.000Z',
        release_at: '2026-12-30T10:00:00.000Z',
        closed_at: null,
        revealed: false,
      });
      expect(() => commitmentSchema.parse(res.body.data)).not.toThrow();
      expect(res.body.data).not.toHaveProperty('reveal_json');
      expect(res.body.data).not.toHaveProperty('ciphertext_b64');
      expect(res.body.data).not.toHaveProperty('fp_master_b64');
      expect(stub.getSelectedColumns()).toBe(
        'id, title, status, merkle_root, ciphertext_sha256, sealed_at, release_at, closed_at'
      );
    });

    it('returns revealed=true when status is closed', async () => {
      const stub = makeCommitmentSupabaseStub({
        row: {
          id: examId,
          title: 'Physics Midterm',
          status: 'closed',
          merkle_root: 'ab'.repeat(32),
          ciphertext_sha256: 'cd'.repeat(32),
          sealed_at: '2026-12-25T09:00:00.000Z',
          release_at: '2026-12-30T10:00:00.000Z',
          closed_at: '2026-12-31T12:00:00.000Z',
        },
      });
      const localApp = createApp({
        examAdapter: createSupabaseExamAdapter(stub.client),
      });

      const res = await request(localApp).get(`/api/v1/public/exams/${examId}/commitment`);
      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);
      expect(res.body.data.revealed).toBe(true);
      expect(res.body.data.closed_at).toBe('2026-12-31T12:00:00.000Z');
      expect(() => commitmentSchema.parse(res.body.data)).not.toThrow();
    });

    it('returns 500 INTERNAL when loading commitment fails', async () => {
      const stub = makeCommitmentSupabaseStub({ row: null, dbError: true });
      const localApp = createApp({
        examAdapter: createSupabaseExamAdapter(stub.client),
      });

      const res = await request(localApp).get(`/api/v1/public/exams/${examId}/commitment`);
      expect(res.status).toBe(500);
      expect(res.body).toEqual({
        ok: false,
        error: {
          code: 'INTERNAL',
          message: 'Failed to load exam commitment',
        },
      });
    });
  });

  describe('GET /api/v1/public/exams/:id/reveal (Route #32)', () => {
    const examId = '11111111-1111-4111-8111-111111111111';

    type PublicRevealDbRow = {
      id: string;
      status: Exam['status'];
      reveal_json: unknown;
      ciphertext_b64?: string;
      fp_master_b64?: string;
    };

    function makeRevealSupabaseStub(options: {
      row: PublicRevealDbRow | null;
      dbError?: boolean;
    }) {
      const queries: string[] = [];
      let selectedColumns: string | null = null;

      const client = {
        from(table: string) {
          queries.push(table);
          const filters: Array<{ field: string; value: unknown }> = [];

          const builder = {
            select(columns?: string) {
              if (table === 'exams') {
                selectedColumns = columns ?? null;
              }
              return builder;
            },
            eq(field: string, value: unknown) {
              filters.push({ field, value });
              return builder;
            },
            async maybeSingle() {
              if (options.dbError) {
                return { data: null, error: { message: 'db error' } };
              }
              if (table === 'exams') {
                const idFilter = filters.find((f) => f.field === 'id')?.value;
                if (!options.row || options.row.id !== idFilter) {
                  return { data: null, error: null };
                }
                return {
                  data: {
                    status: options.row.status,
                    reveal_json: options.row.reveal_json,
                  },
                  error: null,
                };
              }
              return { data: null, error: null };
            },
          };
          return builder;
        },
      };

      return {
        client: client as unknown as SupabaseClient,
        queries,
        getSelectedColumns: () => selectedColumns,
      };
    }

    const validPaper: Paper = {
      v: 1,
      exam_id: examId,
      title: 'Physics Midterm',
      sections: [{ label: 'Section A' }],
      questions: [
        {
          id: 'q01',
          section: 'Section A',
          text: 'What is Newtons second law?',
          options: [
            { id: 'A', text: 'F = ma' },
            { id: 'B', text: 'E = mc^2' },
            { id: 'C', text: 'V = IR' },
            { id: 'D', text: 'PV = nRT' },
          ],
          salt: 'c2FsdA==',
        },
      ],
    };

    it('validates UUID before querying and returns 404 for missing exam without auth', async () => {
      const stub = makeRevealSupabaseStub({ row: null });
      const localApp = createApp({
        examAdapter: createSupabaseExamAdapter(stub.client),
      });

      const invalidRes = await request(localApp).get('/api/v1/public/exams/not-a-uuid/reveal');
      expect(invalidRes.status).toBe(422);
      expect(invalidRes.body.error.code).toBe('VALIDATION');
      expect(stub.queries).toEqual([]);

      const missingRes = await request(localApp).get(`/api/v1/public/exams/${examId}/reveal`);
      expect(missingRes.status).toBe(404);
      expect(missingRes.body.error.code).toBe('NOT_FOUND');
      expect(stub.queries).toEqual(['exams']);
    });

    it('returns 409 CONFLICT when exam exists with status !== closed', async () => {
      const stub = makeRevealSupabaseStub({
        row: {
          id: examId,
          status: 'released',
          reveal_json: validPaper,
        },
      });
      const localApp = createApp({
        examAdapter: createSupabaseExamAdapter(stub.client),
      });

      const res = await request(localApp).get(`/api/v1/public/exams/${examId}/reveal`);
      expect(res.status).toBe(409);
      expect(res.body).toEqual({
        ok: false,
        error: {
          code: 'CONFLICT',
          message: 'Exam reveal is only available once closed',
        },
      });
    });

    it('returns 500 INTERNAL when closed exam has null or invalid reveal_json without exposing raw reveal data', async () => {
      const nullStub = makeRevealSupabaseStub({
        row: {
          id: examId,
          status: 'closed',
          reveal_json: null,
        },
      });
      const nullApp = createApp({
        examAdapter: createSupabaseExamAdapter(nullStub.client),
      });

      const nullRes = await request(nullApp).get(`/api/v1/public/exams/${examId}/reveal`);
      expect(nullRes.status).toBe(500);
      expect(nullRes.body).toEqual({
        ok: false,
        error: {
          code: 'INTERNAL',
          message: 'Closed exam reveal is missing',
        },
      });

      const invalidStub = makeRevealSupabaseStub({
        row: {
          id: examId,
          status: 'closed',
          reveal_json: { secret_leak: 'SENSITIVE_RAW_VALUE', bad: true },
        },
      });
      const invalidApp = createApp({
        examAdapter: createSupabaseExamAdapter(invalidStub.client),
      });

      const invalidRes = await request(invalidApp).get(`/api/v1/public/exams/${examId}/reveal`);
      expect(invalidRes.status).toBe(500);
      expect(invalidRes.body).toEqual({
        ok: false,
        error: {
          code: 'INTERNAL',
          message: 'Closed exam reveal is invalid',
        },
      });
      expect(JSON.stringify(invalidRes.body)).not.toContain('SENSITIVE_RAW_VALUE');
      expect(JSON.stringify(invalidRes.body)).not.toContain('secret_leak');
    });

    it('returns 200 OK with validated Paper only and never selects private exam fields', async () => {
      const stub = makeRevealSupabaseStub({
        row: {
          id: examId,
          status: 'closed',
          reveal_json: validPaper,
          ciphertext_b64: 'c2VjcmV0X2N0',
          fp_master_b64: 'c2VjcmV0X2Zw',
        },
      });
      const localApp = createApp({
        examAdapter: createSupabaseExamAdapter(stub.client),
      });

      const res = await request(localApp).get(`/api/v1/public/exams/${examId}/reveal`);
      expect(res.status).toBe(200);
      expect(res.body.ok).toBe(true);
      expect(res.body.data).toEqual(validPaper);
      expect(() => paperSchema.parse(res.body.data)).not.toThrow();
      expect(res.body.data).not.toHaveProperty('ciphertext_b64');
      expect(res.body.data).not.toHaveProperty('fp_master_b64');
      expect(stub.getSelectedColumns()).toBe('status, reveal_json');
    });

    it('returns 500 INTERNAL when database query fails', async () => {
      const stub = makeRevealSupabaseStub({ row: null, dbError: true });
      const localApp = createApp({
        examAdapter: createSupabaseExamAdapter(stub.client),
      });

      const res = await request(localApp).get(`/api/v1/public/exams/${examId}/reveal`);
      expect(res.status).toBe(500);
      expect(res.body).toEqual({
        ok: false,
        error: {
          code: 'INTERNAL',
          message: 'Failed to load exam reveal',
        },
      });
    });
  });

  describe('GET /api/v1/public/copies/:token (Route #41)', () => {
    type CopyDbRow = {
      id: string;
      exam_id: string;
      centre_id: string;
      run_no: number;
      auth_token: string;
      status: 'reserved' | 'issued';
      issued_at: string | null;
      exams: {
        title: string;
        status: Exam['status'];
        merkle_root: string | null;
      };
    };

    function makeCopySupabaseStub(options: {
      rows: CopyDbRow[];
      dbError?: boolean;
    }) {
      const queries: string[] = [];
      let selectedColumns: string | null = null;

      const client = {
        from(table: string) {
          queries.push(table);
          const filters: Array<{ field: string; value: unknown }> = [];

          const builder = {
            select(columns?: string) {
              if (table === 'print_runs') {
                selectedColumns = columns ?? null;
              }
              return builder;
            },
            eq(field: string, value: unknown) {
              filters.push({ field, value });
              return builder;
            },
            async maybeSingle() {
              if (options.dbError) {
                return { data: null, error: { message: 'db error' } };
              }
              if (table === 'print_runs') {
                const tokenFilter = filters.find((f) => f.field === 'auth_token')?.value;
                const match = options.rows.find((r) => r.auth_token === tokenFilter);
                if (!match) {
                  return { data: null, error: null };
                }
                return {
                  data: {
                    status: match.status,
                    issued_at: match.issued_at,
                    exams: match.exams,
                  },
                  error: null,
                };
              }
              return { data: null, error: null };
            },
          };
          return builder;
        },
      };

      return {
        client: client as unknown as SupabaseClient,
        queries,
        getSelectedColumns: () => selectedColumns,
      };
    }

    const sampleRows: CopyDbRow[] = [
      {
        id: '90000000-0000-4000-8000-000000000001',
        exam_id: '11111111-1111-4111-8111-111111111111',
        centre_id: '00000000-0000-4000-8000-000000000004',
        run_no: 2,
        auth_token: 'RESERVEDTOKEN1234',
        status: 'reserved',
        issued_at: null,
        exams: {
          title: 'Physics Midterm',
          status: 'sealed',
          merkle_root: 'ab'.repeat(32),
        },
      },
      {
        id: '90000000-0000-4000-8000-000000000002',
        exam_id: '11111111-1111-4111-8111-111111111111',
        centre_id: '00000000-0000-4000-8000-000000000004',
        run_no: 1,
        auth_token: 'ISSUEDTOKEN567890',
        status: 'issued',
        issued_at: '2026-12-25T10:01:00.000Z',
        exams: {
          title: 'Physics Midterm',
          status: 'released',
          merkle_root: 'ab'.repeat(32),
        },
      },
      {
        id: '90000000-0000-4000-8000-000000000003',
        exam_id: '11111111-1111-4111-8111-111111111111',
        centre_id: '00000000-0000-4000-8000-000000000004',
        run_no: 3,
        auth_token: 'ISSUEDNOTS1234567',
        status: 'issued',
        issued_at: null,
        exams: {
          title: 'Physics Midterm',
          status: 'released',
          merkle_root: 'ab'.repeat(32),
        },
      },
    ];

    it('returns identical { valid: false } responses for unknown and reserved tokens without auth', async () => {
      const stub = makeCopySupabaseStub({ rows: sampleRows });
      const localApp = createApp({
        examAdapter: createSupabaseExamAdapter(stub.client),
      });

      const unknownRes = await request(localApp).get('/api/v1/public/copies/UNKNOWNTOKEN00000');
      const reservedRes = await request(localApp).get('/api/v1/public/copies/RESERVEDTOKEN1234');

      expect(unknownRes.status).toBe(200);
      expect(reservedRes.status).toBe(200);
      expect(unknownRes.body).toEqual({ ok: true, data: { valid: false } });
      expect(reservedRes.body).toEqual(unknownRes.body);
      expect(() => copyStatusSchema.parse(unknownRes.body.data)).not.toThrow();
      expect(() => copyStatusSchema.parse(reservedRes.body.data)).not.toThrow();
    });

    it('returns public CopyStatus for issued tokens, omits null issued_at, and excludes internal identifiers', async () => {
      const stub = makeCopySupabaseStub({ rows: sampleRows });
      const localApp = createApp({
        examAdapter: createSupabaseExamAdapter(stub.client),
      });

      const res = await request(localApp).get('/api/v1/public/copies/ISSUEDTOKEN567890');
      expect(res.status).toBe(200);
      expect(res.body).toEqual({
        ok: true,
        data: {
          valid: true,
          exam_title: 'Physics Midterm',
          exam_status: 'released',
          issued_at: '2026-12-25T10:01:00.000Z',
          merkle_root: 'ab'.repeat(32),
        },
      });
      expect(() => copyStatusSchema.parse(res.body.data)).not.toThrow();
      expect(stub.getSelectedColumns()).toBe(
        'status, issued_at, exams(title, status, merkle_root)'
      );
      for (const forbiddenKey of ['centre_id', 'centre_code', 'run_no', 'auth_token', 'id', 'exam_id']) {
        expect(res.body.data).not.toHaveProperty(forbiddenKey);
      }

      const noTsRes = await request(localApp).get('/api/v1/public/copies/ISSUEDNOTS1234567');
      expect(noTsRes.status).toBe(200);
      expect(noTsRes.body.data).toEqual({
        valid: true,
        exam_title: 'Physics Midterm',
        exam_status: 'released',
        merkle_root: 'ab'.repeat(32),
      });
      expect(noTsRes.body.data).not.toHaveProperty('issued_at');
      expect(() => copyStatusSchema.parse(noTsRes.body.data)).not.toThrow();
    });

    it('returns 500 INTERNAL when database query fails', async () => {
      const stub = makeCopySupabaseStub({ rows: [], dbError: true });
      const localApp = createApp({
        examAdapter: createSupabaseExamAdapter(stub.client),
      });

      const res = await request(localApp).get('/api/v1/public/copies/ISSUEDTOKEN567890');
      expect(res.status).toBe(500);
      expect(res.body).toEqual({
        ok: false,
        error: {
          code: 'INTERNAL',
          message: 'Failed to verify copy token',
        },
      });
    });

    it('redacts the copy token from request logs while preserving method and route prefix', async () => {
      const stub = makeCopySupabaseStub({ rows: sampleRows });
      const localApp = createApp({
        examAdapter: createSupabaseExamAdapter(stub.client),
      });

      const debugSpy = vi.spyOn(logger, 'debug');
      try {
        const res = await request(localApp).get('/api/v1/public/copies/ISSUEDTOKEN567890');
        expect(res.status).toBe(200);

        expect(debugSpy).toHaveBeenCalled();
        const serializedCalls = JSON.stringify(debugSpy.mock.calls);
        expect(serializedCalls).not.toContain('ISSUEDTOKEN567890');
        expect(debugSpy).toHaveBeenCalledWith(
          { method: 'GET', path: '/api/v1/public/copies/[REDACTED]' },
          'request'
        );
      } finally {
        debugSpy.mockRestore();
      }
    });

    it('enforces the 30/min/IP rate limit on public copy checks in an isolated app instance', async () => {
      const stub = makeCopySupabaseStub({ rows: sampleRows });
      const localApp = createApp({
        examAdapter: createSupabaseExamAdapter(stub.client),
      });

      for (let i = 0; i < 30; i += 1) {
        const res = await request(localApp).get('/api/v1/public/copies/ISSUEDTOKEN567890');
        expect(res.status).toBe(200);
      }

      const limited = await request(localApp).get('/api/v1/public/copies/ISSUEDTOKEN567890');
      expect(limited.status).toBe(429);
      expect(limited.body).toEqual({
        ok: false,
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many requests, please try again later.',
        },
      });
    });
  });

  describe('POST /api/v1/demo/exams/:id/set-release-in (Route #36)', () => {
    const examId = '11111111-1111-4111-8111-111111111111';
    const fixedNow = new Date('2026-12-25T12:00:00.000Z');
    const otherAuthority: Profile = {
      ...sampleProfile,
      id: '00000000-0000-4000-8000-000000000077',
      display_name: 'Other Authority',
    };
    const setterProfile: Profile = {
      id: '00000000-0000-4000-8000-000000000002',
      role: 'setter',
      display_name: 'Setter One',
      sign_pub: 'c2V0dGVyX3NpZ24=',
      box_pub: 'c2V0dGVyX2JveA==',
      centre_code: null,
      city: null,
      lat: null,
      lng: null,
      telegram_chat_id: null,
    };

    const enrolledProfiles: Record<string, Profile> = {
      'authority-token': otherAuthority,
      'setter-token': setterProfile,
    };

    function makeAuthAdapter(profiles: Record<string, Profile>): ApiAuthAdapter {
      return {
        async getUserIdFromToken(token: string) {
          if (token === 'unenrolled-token') return '00000000-0000-4000-8000-000000000099';
          return profiles[token]?.id ?? null;
        },
        async getProfileById(userId: string) {
          return Object.values(profiles).find((p) => p.id === userId) ?? null;
        },
        async listProfiles() {
          return Object.values(profiles);
        },
        async createProfile() {
          throw new Error('not used');
        },
      };
    }

    function makeDemoSupabaseStub(options: {
      exam: Exam | null;
      dbError?: boolean;
      concurrentStatusAfterRead?: Exam['status'];
    }) {
      const queries: string[] = [];
      let currentExam = options.exam ? { ...options.exam } : null;

      const client = {
        from(table: string) {
          queries.push(table);
          const eqFilters: Array<{ field: string; value: unknown }> = [];
          const inFilters: Array<{ field: string; values: unknown[] }> = [];
          let pendingUpdate: Partial<Exam> | null = null;

          const builder = {
            select() {
              return builder;
            },
            update(patch: Partial<Exam>) {
              pendingUpdate = patch;
              return builder;
            },
            eq(field: string, value: unknown) {
              eqFilters.push({ field, value });
              return builder;
            },
            in(field: string, values: unknown[]) {
              inFilters.push({ field, values });
              return builder;
            },
            async maybeSingle() {
              if (options.dbError) {
                return { data: null, error: { message: 'db error' } };
              }
              if (!currentExam) {
                return { data: null, error: null };
              }
              const matchesEq = eqFilters.every(
                (f) => (currentExam as Record<string, unknown>)[f.field] === f.value
              );
              const matchesIn = inFilters.every((f) =>
                f.values.includes((currentExam as Record<string, unknown>)[f.field])
              );
              if (!matchesEq || !matchesIn) {
                return { data: null, error: null };
              }
              if (pendingUpdate) {
                currentExam = { ...currentExam, ...pendingUpdate };
                return { data: currentExam, error: null };
              }
              const readSnapshot = { ...currentExam };
              if (options.concurrentStatusAfterRead) {
                currentExam = { ...currentExam, status: options.concurrentStatusAfterRead };
              }
              return { data: readSnapshot, error: null };
            },
          };
          return builder;
        },
      };

      return {
        client: client as unknown as SupabaseClient,
        queries,
        getCurrentExam: () => currentExam,
      };
    }

    const baseExam: Exam = {
      id: examId,
      title: 'Physics Midterm',
      status: 'sealed',
      timelock_mode: 'beacon',
      threshold_k: 2,
      total_n: 3,
      release_at: '2026-12-30T10:00:00.000Z',
      assembler_id: sampleProfile.id,
      num_questions: 10,
      merkle_root: 'ab'.repeat(32),
      ciphertext_sha256: 'cd'.repeat(32),
      drand_round: null,
      sealed_at: '2026-12-25T09:00:00.000Z',
      closed_at: null,
      created_at: '2026-12-24T09:00:00.000Z',
    };

    it('enforces auth, enrolled profile, authority role, DEMO_DISABLED, UUID, seconds validation, and 404', async () => {
      const disabledStub = makeDemoSupabaseStub({ exam: baseExam });
      const disabledApp = createApp({
        demoMode: false,
        now: () => fixedNow,
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: createSupabaseExamAdapter(disabledStub.client),
      });

      const unauth = await request(disabledApp)
        .post(`/api/v1/demo/exams/${examId}/set-release-in`)
        .send({ seconds: 10 });
      expect(unauth.status).toBe(401);
      expect(unauth.body.error.code).toBe('UNAUTHENTICATED');

      const unenrolled = await request(disabledApp)
        .post(`/api/v1/demo/exams/${examId}/set-release-in`)
        .set('Authorization', 'Bearer unenrolled-token')
        .send({ seconds: 10 });
      expect(unenrolled.status).toBe(403);
      expect(unenrolled.body.error.code).toBe('FORBIDDEN');

      const nonAuth = await request(disabledApp)
        .post(`/api/v1/demo/exams/${examId}/set-release-in`)
        .set('Authorization', 'Bearer setter-token')
        .send({ seconds: 10 });
      expect(nonAuth.status).toBe(403);
      expect(nonAuth.body.error.code).toBe('FORBIDDEN');

      const disabled = await request(disabledApp)
        .post(`/api/v1/demo/exams/${examId}/set-release-in`)
        .set('Authorization', 'Bearer authority-token')
        .send({ seconds: 10 });
      expect(disabled.status).toBe(403);
      expect(disabled.body.error.code).toBe('DEMO_DISABLED');
      expect(disabledStub.queries).toEqual([]);

      const enabledStub = makeDemoSupabaseStub({ exam: null });
      const enabledApp = createApp({
        demoMode: true,
        now: () => fixedNow,
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: createSupabaseExamAdapter(enabledStub.client),
      });

      const badId = await request(enabledApp)
        .post('/api/v1/demo/exams/not-a-uuid/set-release-in')
        .set('Authorization', 'Bearer authority-token')
        .send({ seconds: 10 });
      expect(badId.status).toBe(422);
      expect(badId.body.error.code).toBe('VALIDATION');

      const negSeconds = await request(enabledApp)
        .post(`/api/v1/demo/exams/${examId}/set-release-in`)
        .set('Authorization', 'Bearer authority-token')
        .send({ seconds: -1 });
      expect(negSeconds.status).toBe(422);
      expect(negSeconds.body.error.code).toBe('VALIDATION');

      const floatSeconds = await request(enabledApp)
        .post(`/api/v1/demo/exams/${examId}/set-release-in`)
        .set('Authorization', 'Bearer authority-token')
        .send({ seconds: 1.5 });
      expect(floatSeconds.status).toBe(422);
      expect(floatSeconds.body.error.code).toBe('VALIDATION');
      expect(enabledStub.queries).toEqual([]);

      const missing = await request(enabledApp)
        .post(`/api/v1/demo/exams/${examId}/set-release-in`)
        .set('Authorization', 'Bearer authority-token')
        .send({ seconds: 10 });
      expect(missing.status).toBe(404);
      expect(missing.body.error.code).toBe('NOT_FOUND');
      expect(enabledStub.queries).toEqual(['exams']);
    });

    it('allows zero and positive seconds for any global authority without exam_participants check', async () => {
      const stub = makeDemoSupabaseStub({ exam: baseExam });
      const localApp = createApp({
        demoMode: true,
        now: () => fixedNow,
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: createSupabaseExamAdapter(stub.client),
      });

      const zeroRes = await request(localApp)
        .post(`/api/v1/demo/exams/${examId}/set-release-in`)
        .set('Authorization', 'Bearer authority-token')
        .send({ seconds: 0 });
      expect(zeroRes.status).toBe(200);
      expect(zeroRes.body.data.release_at).toBe('2026-12-25T12:00:00.000Z');
      expect(() => examSchema.parse(zeroRes.body.data)).not.toThrow();

      const posRes = await request(localApp)
        .post(`/api/v1/demo/exams/${examId}/set-release-in`)
        .set('Authorization', 'Bearer authority-token')
        .send({ seconds: 120 });
      expect(posRes.status).toBe(200);
      expect(posRes.body.data.release_at).toBe('2026-12-25T12:02:00.000Z');
      expect(stub.queries).toEqual(['exams', 'exams', 'exams', 'exams']);
    });

    it('enforces beacon (<= sealed) and drand (<= collecting) status boundaries', async () => {
      const beaconStatuses: Array<{ status: Exam['status']; allowed: boolean }> = [
        { status: 'draft', allowed: true },
        { status: 'collecting', allowed: true },
        { status: 'sealed', allowed: true },
        { status: 'released', allowed: false },
        { status: 'closed', allowed: false },
      ];
      for (const { status, allowed } of beaconStatuses) {
        const stub = makeDemoSupabaseStub({
          exam: { ...baseExam, timelock_mode: 'beacon', status },
        });
        const localApp = createApp({
          demoMode: true,
          now: () => fixedNow,
          authAdapter: makeAuthAdapter(enrolledProfiles),
          examAdapter: createSupabaseExamAdapter(stub.client),
        });
        const res = await request(localApp)
          .post(`/api/v1/demo/exams/${examId}/set-release-in`)
          .set('Authorization', 'Bearer authority-token')
          .send({ seconds: 30 });
        expect(res.status).toBe(allowed ? 200 : 409);
        if (!allowed) {
          expect(res.body.error.code).toBe('CONFLICT');
        }
      }

      const drandStatuses: Array<{ status: Exam['status']; allowed: boolean }> = [
        { status: 'draft', allowed: true },
        { status: 'collecting', allowed: true },
        { status: 'sealed', allowed: false },
        { status: 'released', allowed: false },
        { status: 'closed', allowed: false },
      ];
      for (const { status, allowed } of drandStatuses) {
        const stub = makeDemoSupabaseStub({
          exam: { ...baseExam, timelock_mode: 'drand', status },
        });
        const localApp = createApp({
          demoMode: true,
          now: () => fixedNow,
          authAdapter: makeAuthAdapter(enrolledProfiles),
          examAdapter: createSupabaseExamAdapter(stub.client),
        });
        const res = await request(localApp)
          .post(`/api/v1/demo/exams/${examId}/set-release-in`)
          .set('Authorization', 'Bearer authority-token')
          .send({ seconds: 30 });
        expect(res.status).toBe(allowed ? 200 : 409);
        if (!allowed) {
          expect(res.body.error.code).toBe('CONFLICT');
        }
      }
    });

    it('returns 409 CONFLICT and does not modify release_at if status transitions concurrently after initial read', async () => {
      const stub = makeDemoSupabaseStub({
        exam: { ...baseExam, timelock_mode: 'beacon', status: 'sealed' },
        concurrentStatusAfterRead: 'released',
      });
      const localApp = createApp({
        demoMode: true,
        now: () => fixedNow,
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: createSupabaseExamAdapter(stub.client),
      });

      const res = await request(localApp)
        .post(`/api/v1/demo/exams/${examId}/set-release-in`)
        .set('Authorization', 'Bearer authority-token')
        .send({ seconds: 30 });
      expect(res.status).toBe(409);
      expect(res.body).toEqual({
        ok: false,
        error: {
          code: 'CONFLICT',
          message: 'Cannot update release time in the current exam status',
        },
      });
      expect(stub.getCurrentExam()?.release_at).toBe(baseExam.release_at);
    });
  });

  describe('GET /api/v1/handoffs/:code (Route #27)', () => {
    const examId = '11111111-1111-4111-8111-111111111111';
    const fromId = '00000000-0000-4000-8000-000000000001';
    const toId = '00000000-0000-4000-8000-000000000004';

    type HandoffDbRow = {
      code: string;
      exam_id: string;
      from_id: string;
      to_id: string;
      item_label: string;
      item_hash: string;
      status: 'offered' | 'accepted';
      created_at: string;
      accepted_at: string | null;
      internal_note?: string;
    };

    function makeHandoffSupabaseStub(options: {
      rows: HandoffDbRow[];
      dbError?: boolean;
    }) {
      const queries: string[] = [];
      let selectedColumns: string | null = null;

      const client = {
        from(table: string) {
          queries.push(table);
          const filters: Array<{ field: string; value: unknown }> = [];

          const builder = {
            select(columns?: string) {
              if (table === 'handoffs') {
                selectedColumns = columns ?? null;
              }
              return builder;
            },
            eq(field: string, value: unknown) {
              filters.push({ field, value });
              return builder;
            },
            async maybeSingle() {
              if (options.dbError) {
                return { data: null, error: { message: 'db error' } };
              }
              if (table === 'handoffs') {
                const codeFilter = filters.find((f) => f.field === 'code')?.value;
                const match = options.rows.find((r) => r.code === codeFilter);
                if (!match) {
                  return { data: null, error: null };
                }
                if (selectedColumns) {
                  const cols = selectedColumns.split(',').map((c) => c.trim());
                  const projected: Record<string, unknown> = {};
                  for (const col of cols) {
                    projected[col] = (match as Record<string, unknown>)[col];
                  }
                  return { data: projected, error: null };
                }
                return { data: match, error: null };
              }
              return { data: null, error: null };
            },
          };
          return builder;
        },
      };

      return {
        client: client as unknown as SupabaseClient,
        queries,
        getSelectedColumns: () => selectedColumns,
      };
    }

    const offeredRow: HandoffDbRow = {
      code: 'ABCD2345',
      exam_id: examId,
      from_id: fromId,
      to_id: toId,
      item_label: 'Question Packet A',
      item_hash: 'aa'.repeat(32),
      status: 'offered',
      created_at: '2026-12-25T10:00:00.000Z',
      accepted_at: null,
      internal_note: 'secret-internal-note',
    };

    const acceptedRow: HandoffDbRow = {
      ...offeredRow,
      code: 'ACPT2345',
      status: 'accepted',
      accepted_at: '2026-12-25T11:30:00.000Z',
    };

    it('rejects malformed, lowercase, wrong-length, and non-Base32 codes with 422 VALIDATION before querying DB', async () => {
      const stub = makeHandoffSupabaseStub({ rows: [offeredRow] });
      const localApp = createApp({
        examAdapter: createSupabaseExamAdapter(stub.client),
      });

      const malformedCodes = ['abcd2345', 'SHORT23', 'TOOLONG23', 'ABCD0189', 'ABCD234!'];
      for (const badCode of malformedCodes) {
        const res = await request(localApp).get(`/api/v1/handoffs/${badCode}`);
        expect(res.status).toBe(422);
        expect(res.body.error.code).toBe('VALIDATION');
      }
      expect(stub.queries).toEqual([]);
    });

    it('returns exact 404 body for unknown well-formed code', async () => {
      const stub = makeHandoffSupabaseStub({ rows: [offeredRow] });
      const localApp = createApp({
        examAdapter: createSupabaseExamAdapter(stub.client),
      });

      const unknownRes = await request(localApp).get('/api/v1/handoffs/UNKNWN23');
      expect(unknownRes.status).toBe(404);
      expect(unknownRes.body).toEqual({
        valid: false,
        message: 'Handoff code not found.',
      });
    });

    it('returns public Handoff for offered and accepted rows without auth and strips internal fields', async () => {
      const stub = makeHandoffSupabaseStub({ rows: [offeredRow, acceptedRow] });
      const localApp = createApp({
        examAdapter: createSupabaseExamAdapter(stub.client),
      });

      const offeredRes = await request(localApp).get('/api/v1/handoffs/ABCD2345');
      expect(offeredRes.status).toBe(200);
      expect(offeredRes.body.ok).toBe(true);
      expect(offeredRes.body.data).toEqual({
        code: 'ABCD2345',
        exam_id: examId,
        from_id: fromId,
        to_id: toId,
        item_label: 'Question Packet A',
        item_hash: 'aa'.repeat(32),
        status: 'offered',
        created_at: '2026-12-25T10:00:00.000Z',
        accepted_at: null,
      });
      expect(() => handoffSchema.parse(offeredRes.body.data)).not.toThrow();
      expect(offeredRes.body.data).not.toHaveProperty('internal_note');
      expect(stub.getSelectedColumns()).toBe(
        'code, exam_id, from_id, to_id, item_label, item_hash, status, created_at, accepted_at'
      );

      const acceptedRes = await request(localApp).get('/api/v1/handoffs/ACPT2345');
      expect(acceptedRes.status).toBe(200);
      expect(acceptedRes.body.ok).toBe(true);
      expect(acceptedRes.body.data).toEqual({
        code: 'ACPT2345',
        exam_id: examId,
        from_id: fromId,
        to_id: toId,
        item_label: 'Question Packet A',
        item_hash: 'aa'.repeat(32),
        status: 'accepted',
        created_at: '2026-12-25T10:00:00.000Z',
        accepted_at: '2026-12-25T11:30:00.000Z',
      });
      expect(() => handoffSchema.parse(acceptedRes.body.data)).not.toThrow();
    });

    it('redacts the handoff code from request logs', async () => {
      const stub = makeHandoffSupabaseStub({ rows: [offeredRow] });
      const localApp = createApp({
        examAdapter: createSupabaseExamAdapter(stub.client),
      });

      const debugSpy = vi.spyOn(logger, 'debug');
      try {
        const res = await request(localApp).get('/api/v1/handoffs/ABCD2345');
        expect(res.status).toBe(200);
        const serialized = JSON.stringify(debugSpy.mock.calls);
        expect(serialized).not.toContain('ABCD2345');
        expect(debugSpy).toHaveBeenCalledWith(
          { method: 'GET', path: '/api/v1/handoffs/[REDACTED]' },
          'request'
        );
      } finally {
        debugSpy.mockRestore();
      }
    });

    it('enforces the 30/min/IP rate limit on handoff lookups in an isolated app instance', async () => {
      const stub = makeHandoffSupabaseStub({ rows: [offeredRow] });
      const localApp = createApp({
        examAdapter: createSupabaseExamAdapter(stub.client),
      });

      for (let i = 0; i < 30; i += 1) {
        const res = await request(localApp).get('/api/v1/handoffs/ABCD2345');
        expect(res.status).toBe(200);
      }

      const limited = await request(localApp).get('/api/v1/handoffs/ABCD2345');
      expect(limited.status).toBe(429);
      expect(limited.body).toEqual({
        ok: false,
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many requests, please try again later.',
        },
      });
    });

    it('returns 500 INTERNAL when database lookup fails', async () => {
      const stub = makeHandoffSupabaseStub({ rows: [], dbError: true });
      const localApp = createApp({
        examAdapter: createSupabaseExamAdapter(stub.client),
      });

      const res = await request(localApp).get('/api/v1/handoffs/ABCD2345');
      expect(res.status).toBe(500);
      expect(res.body).toEqual({
        ok: false,
        error: {
          code: 'INTERNAL',
          message: 'Failed to load handoff',
        },
      });
    });
  });

  describe('POST /api/v1/demo/exams/:id/tamper and /restore (Routes #34 & #35)', () => {
    const examId = '11111111-1111-4111-8111-111111111111';
    const otherAuthority: Profile = {
      ...sampleProfile,
      id: '00000000-0000-4000-8000-000000000077',
      display_name: 'Other Authority',
    };
    const setterProfile: Profile = {
      id: '00000000-0000-4000-8000-000000000002',
      role: 'setter',
      display_name: 'Setter One',
      sign_pub: 'c2V0dGVyX3NpZ24=',
      box_pub: 'c2V0dGVyX2JveA==',
      centre_code: null,
      city: null,
      lat: null,
      lng: null,
      telegram_chat_id: null,
    };
    const enrolledProfiles: Record<string, Profile> = {
      'authority-token': otherAuthority,
      'setter-token': setterProfile,
    };

    function makeAuthAdapter(profiles: Record<string, Profile>): ApiAuthAdapter {
      return {
        async getUserIdFromToken(token: string) {
          if (token === 'unenrolled-token') return '00000000-0000-4000-8000-000000000099';
          return profiles[token]?.id ?? null;
        },
        async getProfileById(userId: string) {
          return Object.values(profiles).find((p) => p.id === userId) ?? null;
        },
        async listProfiles() {
          return Object.values(profiles);
        },
        async createProfile() {
          throw new Error('not used');
        },
      };
    }

    function makeTamperSupabaseStub(options: {
      examExists: boolean;
      entries: CustodyEntry[];
      failOn?:
        | 'backup_insert'
        | 'custody_update'
        | 'backups_read'
        | 'restore_update'
        | 'restore_second_update'
        | 'backup_delete';
    }) {
      const ops: string[] = [];
      let entries = options.entries.map((e) => ({ ...e }));
      let backups: Array<{ exam_id: string; seq: number; original: CustodyEntry }> = [];

      const client = {
        async rpc(fnName: string, params: Record<string, unknown>) {
          ops.push(`rpc:${fnName}`);
          const snapshotEntries = entries.map((e) => ({ ...e }));
          const snapshotBackups = backups.map((b) => ({
            exam_id: b.exam_id,
            seq: b.seq,
            original: { ...b.original },
          }));

          const rollback = () => {
            entries = snapshotEntries;
            backups = snapshotBackups;
          };

          if (fnName === 'demo_tamper_custody') {
            const pExamId = params.p_exam_id as string;
            const pSeq = params.p_seq as number;
            const pField = params.p_field as 'note' | 'event_type';
            const pValue = params.p_value as string;

            ops.push('exams');
            if (!options.examExists || pExamId !== examId) {
              return { data: { status: 'exam_not_found' }, error: null };
            }

            ops.push('custody_read');
            const target = entries.find((e) => e.exam_id === pExamId && e.seq === pSeq);
            if (!target) {
              return { data: { status: 'entry_not_found' }, error: null };
            }

            ops.push('backup_insert');
            if (options.failOn === 'backup_insert') {
              rollback();
              return { data: null, error: { message: 'db error' } };
            }

            const duplicate = backups.some((b) => b.exam_id === pExamId && b.seq === pSeq);
            if (duplicate) {
              return { data: { status: 'already_backed_up' }, error: null };
            }

            backups.push({
              exam_id: pExamId,
              seq: pSeq,
              original: { ...target },
            });

            ops.push('custody_update');
            if (options.failOn === 'custody_update') {
              rollback();
              return { data: null, error: { message: 'db error' } };
            }

            target[pField] = pValue;
            return { data: { status: 'tampered', seq: pSeq }, error: null };
          }

          if (fnName === 'demo_restore_custody') {
            const pExamId = params.p_exam_id as string;
            ops.push('exams');
            if (!options.examExists || pExamId !== examId) {
              return { data: { status: 'exam_not_found' }, error: null };
            }

            ops.push('backups_read');
            if (options.failOn === 'backups_read') {
              rollback();
              return { data: null, error: { message: 'db error' } };
            }

            const examBackups = backups
              .filter((b) => b.exam_id === pExamId)
              .sort((a, b) => a.seq - b.seq);
            if (examBackups.length === 0) {
              return { data: { status: 'no_backup' }, error: null };
            }

            for (let i = 0; i < examBackups.length; i += 1) {
              const b = examBackups[i];
              ops.push(`restore_update:${b.seq}`);
              if (
                options.failOn === 'restore_update' ||
                (options.failOn === 'restore_second_update' && i === 1)
              ) {
                rollback();
                return { data: null, error: { message: 'db error' } };
              }
              const target = entries.find((e) => e.exam_id === pExamId && e.seq === b.seq);
              if (!target) {
                rollback();
                return { data: null, error: { message: 'CUSTODY_ENTRY_MISSING' } };
              }
              target.note = b.original.note;
              target.event_type = b.original.event_type;
            }

            ops.push('backup_delete');
            if (options.failOn === 'backup_delete') {
              rollback();
              return { data: null, error: { message: 'db error' } };
            }
            backups = backups.filter((b) => b.exam_id !== pExamId);

            return { data: { status: 'restored' }, error: null };
          }

          return { data: null, error: { message: `unknown rpc ${fnName}` } };
        },
      };

      return {
        client: client as unknown as SupabaseClient,
        ops,
        getEntries: () => entries,
        getBackups: () => backups,
      };
    }

    const baseEntry: CustodyEntry = {
      exam_id: examId,
      seq: 1,
      actor_id: sampleProfile.id,
      actor_role: 'authority',
      signer: 'server',
      event_type: 'exam_created',
      subject_hash: null,
      note: 'Original note',
      client_ts: '2026-12-25T10:00:00.000Z',
      nonce: 'aa'.repeat(16),
      signature: 'c2ln',
      prev_hash: '0'.repeat(64),
      entry_hash: '11'.repeat(32),
      created_at: '2026-12-25T10:00:01.000Z',
    };

    const secondEntry: CustodyEntry = {
      ...baseEntry,
      seq: 2,
      event_type: 'collection_opened',
      note: 'Second original note',
      prev_hash: '11'.repeat(32),
      entry_hash: '22'.repeat(32),
    };

    it('enforces auth, authority role, DEMO_DISABLED, UUID, and body validation for #34 and #35', async () => {
      const disabledStub = makeTamperSupabaseStub({ examExists: true, entries: [baseEntry] });
      const disabledApp = createApp({
        demoMode: false,
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: createSupabaseExamAdapter(disabledStub.client),
      });

      const unauth34 = await request(disabledApp)
        .post(`/api/v1/demo/exams/${examId}/tamper`)
        .send({ seq: 1, field: 'note', value: 'x' });
      expect(unauth34.status).toBe(401);

      const unenrolled35 = await request(disabledApp)
        .post(`/api/v1/demo/exams/${examId}/restore`)
        .set('Authorization', 'Bearer unenrolled-token');
      expect(unenrolled35.status).toBe(403);
      expect(unenrolled35.body.error.code).toBe('FORBIDDEN');

      const setter34 = await request(disabledApp)
        .post(`/api/v1/demo/exams/${examId}/tamper`)
        .set('Authorization', 'Bearer setter-token')
        .send({ seq: 1, field: 'note', value: 'x' });
      expect(setter34.status).toBe(403);

      const disabled34 = await request(disabledApp)
        .post(`/api/v1/demo/exams/${examId}/tamper`)
        .set('Authorization', 'Bearer authority-token')
        .send({ seq: 1, field: 'note', value: 'x' });
      expect(disabled34.status).toBe(403);
      expect(disabled34.body.error.code).toBe('DEMO_DISABLED');

      const disabled35 = await request(disabledApp)
        .post(`/api/v1/demo/exams/${examId}/restore`)
        .set('Authorization', 'Bearer authority-token');
      expect(disabled35.status).toBe(403);
      expect(disabled35.body.error.code).toBe('DEMO_DISABLED');
      expect(disabledStub.ops).toEqual([]);

      const enabledStub = makeTamperSupabaseStub({ examExists: false, entries: [] });
      const enabledApp = createApp({
        demoMode: true,
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: createSupabaseExamAdapter(enabledStub.client),
      });

      const badId = await request(enabledApp)
        .post('/api/v1/demo/exams/not-a-uuid/tamper')
        .set('Authorization', 'Bearer authority-token')
        .send({ seq: 1, field: 'note', value: 'x' });
      expect(badId.status).toBe(422);
      expect(badId.body.error.code).toBe('VALIDATION');

      for (const badBody of [
        { seq: 0, field: 'note', value: 'x' },
        { seq: 1.5, field: 'note', value: 'x' },
        { seq: 1, field: 'subject_hash', value: 'x' },
        { seq: 1, field: 'note', value: '' },
      ]) {
        const res = await request(enabledApp)
          .post(`/api/v1/demo/exams/${examId}/tamper`)
          .set('Authorization', 'Bearer authority-token')
          .send(badBody);
        expect(res.status).toBe(422);
        expect(res.body.error.code).toBe('VALIDATION');
      }
      expect(enabledStub.ops).toEqual([]);

      const missingExam34 = await request(enabledApp)
        .post(`/api/v1/demo/exams/${examId}/tamper`)
        .set('Authorization', 'Bearer authority-token')
        .send({ seq: 1, field: 'note', value: 'x' });
      expect(missingExam34.status).toBe(404);
      expect(missingExam34.body.error.code).toBe('NOT_FOUND');

      const missingExam35 = await request(enabledApp)
        .post(`/api/v1/demo/exams/${examId}/restore`)
        .set('Authorization', 'Bearer authority-token');
      expect(missingExam35.status).toBe(404);
      expect(missingExam35.body.error.code).toBe('NOT_FOUND');
    });

    it('backs up original row before mutating without recomputing hashes, rejects unknown seq and repeated tamper, and restores cleanly', async () => {
      const stub = makeTamperSupabaseStub({ examExists: true, entries: [baseEntry] });
      const localApp = createApp({
        demoMode: true,
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: createSupabaseExamAdapter(stub.client),
      });

      const restoreBeforeTamper = await request(localApp)
        .post(`/api/v1/demo/exams/${examId}/restore`)
        .set('Authorization', 'Bearer authority-token');
      expect(restoreBeforeTamper.status).toBe(409);
      expect(restoreBeforeTamper.body).toEqual({
        ok: false,
        error: {
          code: 'CONFLICT',
          message: 'No custody tamper backup exists for this exam',
        },
      });

      const missingSeq = await request(localApp)
        .post(`/api/v1/demo/exams/${examId}/tamper`)
        .set('Authorization', 'Bearer authority-token')
        .send({ seq: 99, field: 'note', value: 'Tampered' });
      expect(missingSeq.status).toBe(404);
      expect(missingSeq.body.error.code).toBe('NOT_FOUND');

      const tamperRes = await request(localApp)
        .post(`/api/v1/demo/exams/${examId}/tamper`)
        .set('Authorization', 'Bearer authority-token')
        .send({ seq: 1, field: 'note', value: 'Tampered note' });
      expect(tamperRes.status).toBe(200);
      expect(tamperRes.body).toEqual({ ok: true, data: { tampered: true, seq: 1 } });
      expect(() => demoTamperResponseSchema.parse(tamperRes.body.data)).not.toThrow();
      expect(stub.ops).toContain('backup_insert');
      expect(stub.ops.indexOf('backup_insert')).toBeLessThan(stub.ops.indexOf('custody_update'));
      expect(stub.getBackups()).toHaveLength(1);
      expect(stub.getBackups()[0].original.note).toBe('Original note');
      expect(stub.getEntries()[0].note).toBe('Tampered note');
      expect(stub.getEntries()[0].entry_hash).toBe(baseEntry.entry_hash);

      const repeatTamper = await request(localApp)
        .post(`/api/v1/demo/exams/${examId}/tamper`)
        .set('Authorization', 'Bearer authority-token')
        .send({ seq: 1, field: 'event_type', value: 'tampered_event' });
      expect(repeatTamper.status).toBe(409);
      expect(repeatTamper.body).toEqual({
        ok: false,
        error: {
          code: 'CONFLICT',
          message: 'Custody entry already has a tamper backup',
        },
      });
      expect(stub.getBackups()).toHaveLength(1);
      expect(stub.getBackups()[0].original.note).toBe('Original note');
      expect(stub.getEntries()[0].note).toBe('Tampered note');
      expect(stub.getEntries()[0].event_type).toBe('exam_created');

      const restoreRes = await request(localApp)
        .post(`/api/v1/demo/exams/${examId}/restore`)
        .set('Authorization', 'Bearer authority-token');
      expect(restoreRes.status).toBe(200);
      expect(restoreRes.body).toEqual({ ok: true, data: { restored: true } });
      expect(() => demoRestoreResponseSchema.parse(restoreRes.body.data)).not.toThrow();
      expect(stub.getEntries()[0].note).toBe('Original note');
      expect(stub.getEntries()[0].event_type).toBe('exam_created');
      expect(stub.getBackups()).toHaveLength(0);

      const repeatRestore = await request(localApp)
        .post(`/api/v1/demo/exams/${examId}/restore`)
        .set('Authorization', 'Bearer authority-token');
      expect(repeatRestore.status).toBe(409);
      expect(repeatRestore.body).toEqual({
        ok: false,
        error: {
          code: 'CONFLICT',
          message: 'No custody tamper backup exists for this exam',
        },
      });
    });

    it('rolls back transactional state on tamper update, restore update, backup deletion, and multi-backup partial restore failures', async () => {
      const tamperFailStub = makeTamperSupabaseStub({
        examExists: true,
        entries: [baseEntry],
        failOn: 'custody_update',
      });
      const tamperFailApp = createApp({
        demoMode: true,
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: createSupabaseExamAdapter(tamperFailStub.client),
      });
      const tamperFailRes = await request(tamperFailApp)
        .post(`/api/v1/demo/exams/${examId}/tamper`)
        .set('Authorization', 'Bearer authority-token')
        .send({ seq: 1, field: 'note', value: 'Tampered' });
      expect(tamperFailRes.status).toBe(500);
      expect(tamperFailRes.body.error.code).toBe('INTERNAL');
      expect(tamperFailStub.getBackups()).toHaveLength(0);
      expect(tamperFailStub.getEntries()[0].note).toBe('Original note');

      const singleRestoreOpts = {
        examExists: true,
        entries: [baseEntry],
        failOn: undefined as
          | 'backup_insert'
          | 'custody_update'
          | 'backups_read'
          | 'restore_update'
          | 'restore_second_update'
          | 'backup_delete'
          | undefined,
      };
      const failRestoreStub = makeTamperSupabaseStub(singleRestoreOpts);
      const failRestoreApp = createApp({
        demoMode: true,
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: createSupabaseExamAdapter(failRestoreStub.client),
      });
      expect(
        (
          await request(failRestoreApp)
            .post(`/api/v1/demo/exams/${examId}/tamper`)
            .set('Authorization', 'Bearer authority-token')
            .send({ seq: 1, field: 'note', value: 'Tampered 1' })
        ).status
      ).toBe(200);

      singleRestoreOpts.failOn = 'restore_update';
      const singleFailRes = await request(failRestoreApp)
        .post(`/api/v1/demo/exams/${examId}/restore`)
        .set('Authorization', 'Bearer authority-token');
      expect(singleFailRes.status).toBe(500);
      expect(singleFailRes.body.error.code).toBe('INTERNAL');
      expect(failRestoreStub.getEntries()[0].note).toBe('Tampered 1');
      expect(failRestoreStub.getBackups()).toHaveLength(1);
      expect(failRestoreStub.getBackups()[0].original.note).toBe('Original note');

      const multiStubOpts = {
        examExists: true,
        entries: [baseEntry, secondEntry],
        failOn: undefined as
          | 'backup_insert'
          | 'custody_update'
          | 'backups_read'
          | 'restore_update'
          | 'restore_second_update'
          | 'backup_delete'
          | undefined,
      };
      const multiStub = makeTamperSupabaseStub(multiStubOpts);
      const multiApp = createApp({
        demoMode: true,
        authAdapter: makeAuthAdapter(enrolledProfiles),
        examAdapter: createSupabaseExamAdapter(multiStub.client),
      });

      expect(
        (
          await request(multiApp)
            .post(`/api/v1/demo/exams/${examId}/tamper`)
            .set('Authorization', 'Bearer authority-token')
            .send({ seq: 1, field: 'note', value: 'Tampered 1' })
        ).status
      ).toBe(200);
      expect(
        (
          await request(multiApp)
            .post(`/api/v1/demo/exams/${examId}/tamper`)
            .set('Authorization', 'Bearer authority-token')
            .send({ seq: 2, field: 'event_type', value: 'tampered_event' })
        ).status
      ).toBe(200);

      // 1) Failure on first restore update rolls back without partial state
      multiStubOpts.failOn = 'restore_update';
      const r1 = await request(multiApp)
        .post(`/api/v1/demo/exams/${examId}/restore`)
        .set('Authorization', 'Bearer authority-token');
      expect(r1.status).toBe(500);
      expect(multiStub.getEntries()[0].note).toBe('Tampered 1');
      expect(multiStub.getEntries()[1].event_type).toBe('tampered_event');
      expect(multiStub.getBackups()).toHaveLength(2);

      // 2) Failure on second backup restore rolls back first restore too
      multiStubOpts.failOn = 'restore_second_update';
      const r2 = await request(multiApp)
        .post(`/api/v1/demo/exams/${examId}/restore`)
        .set('Authorization', 'Bearer authority-token');
      expect(r2.status).toBe(500);
      expect(multiStub.getEntries()[0].note).toBe('Tampered 1');
      expect(multiStub.getEntries()[1].event_type).toBe('tampered_event');
      expect(multiStub.getBackups()).toHaveLength(2);

      // 3) Failure on backup delete rolls back all custody restorations
      multiStubOpts.failOn = 'backup_delete';
      const r3 = await request(multiApp)
        .post(`/api/v1/demo/exams/${examId}/restore`)
        .set('Authorization', 'Bearer authority-token');
      expect(r3.status).toBe(500);
      expect(multiStub.getEntries()[0].note).toBe('Tampered 1');
      expect(multiStub.getEntries()[1].event_type).toBe('tampered_event');
      expect(multiStub.getBackups()).toHaveLength(2);

      // 4) Clean retry succeeds and restores both rows atomically
      multiStubOpts.failOn = undefined;
      const r4 = await request(multiApp)
        .post(`/api/v1/demo/exams/${examId}/restore`)
        .set('Authorization', 'Bearer authority-token');
      expect(r4.status).toBe(200);
      expect(r4.body).toEqual({ ok: true, data: { restored: true } });
      expect(multiStub.getEntries()[0].note).toBe('Original note');
      expect(multiStub.getEntries()[1].event_type).toBe('collection_opened');
      expect(multiStub.getBackups()).toHaveLength(0);
    });
  });

  it('unknown API routes return 404 NOT_FOUND in standard envelope', async () => {
    const res = await request(app).get('/api/v1/does-not-exist');
    expect(res.status).toBe(404);
    expect(res.body).toEqual({
      ok: false,
      error: {
        code: 'NOT_FOUND',
        message: 'Route not found.',
      },
    });
  });

  it('rate-limited requests return 429 RATE_LIMITED in standard envelope', async () => {
    const limitedApp = createApp({
      rateLimitMax: 2,
      authAdapter: makeAuthAdapter(),
    });
    const first = await request(limitedApp).get('/api/v1/health');
    const second = await request(limitedApp).get('/api/v1/health');
    const third = await request(limitedApp).get('/api/v1/health');

    expect(first.status).toBe(200);
    expect(second.status).toBe(200);
    expect(third.status).toBe(429);
    expect(third.body).toEqual({
      ok: false,
      error: {
        code: 'RATE_LIMITED',
        message: 'Too many requests, please try again later.',
      },
    });
  });
});
