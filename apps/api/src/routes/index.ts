import { Router } from 'express';
import rateLimit from 'express-rate-limit';
import {
  ERROR_CODES,
  demoSetReleaseInRequestSchema,
  demoTamperRequestSchema,
  enrollRequestSchema,
  roleSchema,
  uuidSchema,
  type Exam,
  type ExamDetail,
  type ReleaseStatus,
  type RosterEntry,
} from '@sealedtime/contracts';
import { env } from '../lib/env.js';
import { getSystemPublicKeys, type SystemPublicKeys } from '../lib/keys.js';
import {
  createSupabaseAuthAdapter,
  createSupabaseExamAdapter,
  mapPublicExam,
  type ApiAuthAdapter,
  type ApiExamAdapter,
  type ExamDetailRecords,
  type ExamReleaseRecord,
} from '../lib/supabase.js';
import { requireAuth, requireProfile, type AuthenticatedLocals } from '../middleware/auth.js';
import { AppError, notImplementedHandler } from '../middleware/error.js';
import { validateBody } from '../middleware/validate.js';

export interface ApiRouterDeps {
  auth?: ApiAuthAdapter;
  exams?: ApiExamAdapter;
  getSystemKeys?: () => SystemPublicKeys;
  authorityInviteCode?: string;
  publicCopiesRateLimitMax?: number;
  handoffLookupRateLimitMax?: number;
  demoMode?: boolean;
  now?: () => Date;
}

const BASE32_HANDOFF_CODE_RE = /^[A-Z2-7]{8}$/;

function buildReleaseStatus(
  exam: Exam,
  custodians: Array<{ custodian_id: string; display_name: string }>,
  releases: ExamReleaseRecord[],
  fallbackApprovalsCount: number,
  nowMs: number
): ReleaseStatus {
  const releasedMap = new Map(releases.map((r) => [r.custodian_id, r.released_at]));
  const nameById = new Map(custodians.map((c) => [c.custodian_id, c.display_name]));

  const k = exam.threshold_k;
  const n = exam.total_n;
  const releaseAtMs = Date.parse(exam.release_at);
  const approvals = fallbackApprovalsCount;
  const isTimeOpen = nowMs >= releaseAtMs;
  const isQuorumOverride = !isTimeOpen && approvals >= k;
  const beaconOpen = isTimeOpen || isQuorumOverride;
  const beaconKind: ReleaseStatus['beacon_kind'] = isTimeOpen
    ? 'time'
    : isQuorumOverride
      ? 'quorum_override'
      : null;

  return {
    k,
    n,
    beacon_open: beaconOpen,
    beacon_kind: beaconKind,
    seconds_remaining: beaconOpen ? 0 : Math.max(0, Math.ceil((releaseAtMs - nowMs) / 1000)),
    released: releases.map((r) => ({
      custodian_id: r.custodian_id,
      display_name: nameById.get(r.custodian_id) ?? '',
      released_at: r.released_at,
    })),
    pending: custodians
      .filter((c) => !releasedMap.has(c.custodian_id))
      .map((c) => ({
        custodian_id: c.custodian_id,
        display_name: c.display_name,
      })),
    fallback: {
      approvals,
      needed: k,
    },
  };
}

function buildExamDetail(
  records: ExamDetailRecords,
  callerId: string,
  nowMs: number
): ExamDetail | null {
  const callerParticipant = records.participants.find((p) => p.profile.id === callerId);
  const myRole =
    callerParticipant?.role ?? (records.exam.assembler_id === callerId ? 'authority' : null);
  if (!myRole) {
    return null;
  }

  const submittedSet = new Set(records.submittedSetterIds);
  const claimedSet = new Set(records.claimedCustodianIds);
  const releasedMap = new Map(records.releases.map((r) => [r.custodian_id, r.released_at]));
  const ciphertextSet = new Set(records.ciphertextReceivedCentreIds);

  const roster: RosterEntry[] = records.participants.map((p) => {
    let state: RosterEntry['state'];
    switch (p.role) {
      case 'authority':
        state = {};
        break;
      case 'setter':
        state = { submitted: submittedSet.has(p.profile.id) };
        break;
      case 'custodian':
        state = {
          claimed: claimedSet.has(p.profile.id),
          released: releasedMap.has(p.profile.id),
        };
        break;
      case 'centre':
        state = {
          ciphertext_received: ciphertextSet.has(p.profile.id),
          runs: records.issuedRunsByCentre[p.profile.id] ?? 0,
        };
        break;
    }

    return {
      profile: p.profile,
      role: p.role,
      state,
    };
  });

  const custodians = records.participants
    .filter((p) => p.role === 'custodian')
    .map((p) => ({
      custodian_id: p.profile.id,
      display_name: p.profile.display_name,
    }));

  const release = buildReleaseStatus(
    records.exam,
    custodians,
    records.releases,
    records.fallbackApprovalsCount,
    nowMs
  );

  return {
    exam: mapPublicExam(records.exam),
    roster,
    my_role: myRole,
    submissions_count: records.submissionsCount,
    release,
  };
}

export function createApiRouter(deps: ApiRouterDeps = {}): Router {
  const router = Router();
  const auth = deps.auth ?? createSupabaseAuthAdapter();
  const exams = deps.exams ?? createSupabaseExamAdapter();
  const resolveSystemKeys = deps.getSystemKeys ?? (() => getSystemPublicKeys());
  const authorityInviteCode = deps.authorityInviteCode ?? env.AUTHORITY_INVITE_CODE;
  const demoMode = deps.demoMode ?? env.DEMO_MODE;
  const getNow = deps.now ?? (() => new Date());
  const publicCopiesLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: deps.publicCopiesRateLimitMax ?? 30,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        ok: false,
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many requests, please try again later.',
        },
      });
    },
  });
  const handoffLookupLimiter = rateLimit({
    windowMs: 60 * 1000,
    max: deps.handoffLookupRateLimitMax ?? 30,
    standardHeaders: true,
    legacyHeaders: false,
    handler: (_req, res) => {
      res.status(429).json({
        ok: false,
        error: {
          code: 'RATE_LIMITED',
          message: 'Too many requests, please try again later.',
        },
      });
    },
  });

  // 1
  router.get('/health', (_req, res) => {
    res.json({
      ok: true,
      data: {
        status: 'ok',
        time: new Date().toISOString(),
      },
    });
  });

  // 2
  router.get('/system/keys', (_req, res, next) => {
    try {
      res.json({
        ok: true,
        data: resolveSystemKeys(),
      });
    } catch (err) {
      next(err);
    }
  });
  // 3
  router.post(
    '/enroll',
    requireAuth(auth),
    validateBody(enrollRequestSchema),
    async (req, res, next) => {
      try {
        const { userId } = res.locals as AuthenticatedLocals;
        if (!userId) {
          throw new AppError('UNAUTHENTICATED', 'Missing authenticated user');
        }

        const existing = await auth.getProfileById(userId);
        if (existing) {
          throw new AppError('CONFLICT', 'User profile is already enrolled');
        }

        const body = req.body as ReturnType<typeof enrollRequestSchema.parse>;

        if (body.role === 'authority') {
          if (!authorityInviteCode || authorityInviteCode.trim().length === 0) {
            throw new AppError('INTERNAL', 'Authority invite code is not configured');
          }
          if (!body.invite_code || body.invite_code !== authorityInviteCode) {
            throw new AppError('FORBIDDEN', 'Invalid authority invite code');
          }
        }

        if (body.role === 'centre') {
          if (!body.centre_code) {
            throw new AppError('VALIDATION', 'centre_code is required for centre enrollments');
          }
          const hasLat = body.lat !== undefined;
          const hasLng = body.lng !== undefined;
          if (hasLat !== hasLng) {
            throw new AppError(
              'VALIDATION',
              'lat and lng must be provided together or omitted together'
            );
          }
        } else if (
          body.centre_code !== undefined ||
          body.city !== undefined ||
          body.lat !== undefined ||
          body.lng !== undefined
        ) {
          throw new AppError(
            'VALIDATION',
            'centre_code, city, lat, and lng are only allowed for centre enrollments'
          );
        }

        const profile = await auth.createProfile({
          id: userId,
          role: body.role,
          display_name: body.display_name,
          sign_pub: body.sign_pub,
          box_pub: body.box_pub,
          centre_code: body.role === 'centre' ? (body.centre_code ?? null) : null,
          city: body.role === 'centre' ? (body.city ?? null) : null,
          lat: body.role === 'centre' ? (body.lat ?? null) : null,
          lng: body.role === 'centre' ? (body.lng ?? null) : null,
        });

        res.json({
          ok: true,
          data: profile,
        });
      } catch (err) {
        next(err);
      }
    }
  );
  // 4
  router.get('/me', requireAuth(auth), requireProfile(auth), (_req, res) => {
    const { profile } = res.locals as AuthenticatedLocals;
    res.json({
      ok: true,
      data: profile,
    });
  });
  // 5
  router.get('/participants', requireAuth(auth), requireProfile(auth), async (req, res, next) => {
    try {
      let role: ReturnType<typeof roleSchema.parse> | undefined;
      if (req.query.role !== undefined) {
        const parsedRole = roleSchema.safeParse(req.query.role);
        if (!parsedRole.success) {
          throw new AppError('VALIDATION', 'Invalid role filter', parsedRole.error.flatten());
        }
        role = parsedRole.data;
      }

      const participants = await auth.listProfiles(role);
      res.json({
        ok: true,
        data: participants,
      });
    } catch (err) {
      next(err);
    }
  });
  // 6
  router.post('/exams', notImplementedHandler);
  // 7
  router.get('/exams', requireAuth(auth), requireProfile(auth), async (_req, res, next) => {
    try {
      const { profile } = res.locals as AuthenticatedLocals;
      if (!profile) {
        throw new AppError('FORBIDDEN', 'User profile is not enrolled');
      }

      const list = await exams.listExamsForUser(profile.id);
      res.json({
        ok: true,
        data: list.map(mapPublicExam),
      });
    } catch (err) {
      next(err);
    }
  });
  // 8
  router.get('/exams/:id', requireAuth(auth), requireProfile(auth), async (req, res, next) => {
    try {
      const parsedId = uuidSchema.safeParse(req.params.id);
      if (!parsedId.success) {
        throw new AppError('VALIDATION', 'Invalid exam id', parsedId.error.flatten());
      }

      const { profile } = res.locals as AuthenticatedLocals;
      if (!profile) {
        throw new AppError('FORBIDDEN', 'User profile is not enrolled');
      }

      const records = await exams.getExamDetailRecords(parsedId.data, profile.id);
      if (!records) {
        throw new AppError('NOT_FOUND', 'Exam not found');
      }

      const detail = buildExamDetail(records, profile.id, getNow().getTime());
      if (!detail) {
        throw new AppError('FORBIDDEN', 'You are not a participant in this exam');
      }

      res.json({
        ok: true,
        data: detail,
      });
    } catch (err) {
      next(err);
    }
  });
  // 9
  router.post('/exams/:id/open-collection', notImplementedHandler);
  // 10
  router.post('/exams/:id/submissions', notImplementedHandler);
  // 11
  router.get(
    '/exams/:id/submissions',
    requireAuth(auth),
    requireProfile(auth),
    async (req, res, next) => {
      try {
        const { profile } = res.locals as AuthenticatedLocals;
        if (!profile) {
          throw new AppError('FORBIDDEN', 'User profile is not enrolled');
        }
        if (profile.role !== 'authority') {
          throw new AppError('FORBIDDEN', 'Only authority users can view submissions');
        }

        const parsedId = uuidSchema.safeParse(req.params.id);
        if (!parsedId.success) {
          throw new AppError('VALIDATION', 'Invalid exam id', parsedId.error.flatten());
        }

        const submissions = await exams.getExamSubmissions(parsedId.data, profile.id);
        if (!submissions) {
          throw new AppError('NOT_FOUND', 'Exam not found');
        }

        res.json({
          ok: true,
          data: submissions,
        });
      } catch (err) {
        next(err);
      }
    }
  );
  // 12
  router.post('/exams/:id/seal', notImplementedHandler);
  // 13
  router.get(
    '/exams/:id/ciphertext',
    requireAuth(auth),
    requireProfile(auth),
    async (req, res, next) => {
      try {
        const parsedId = uuidSchema.safeParse(req.params.id);
        if (!parsedId.success) {
          throw new AppError('VALIDATION', 'Invalid exam id', parsedId.error.flatten());
        }

        const { profile } = res.locals as AuthenticatedLocals;
        if (!profile) {
          throw new AppError('FORBIDDEN', 'User profile is not enrolled');
        }

        const ciphertext = await exams.getExamCiphertext(parsedId.data, profile.id);
        if (!ciphertext) {
          throw new AppError('NOT_FOUND', 'Exam not found');
        }

        res.json({
          ok: true,
          data: ciphertext,
        });
      } catch (err) {
        next(err);
      }
    }
  );
  // 14
  router.get('/exams/:id/my-share', requireAuth(auth), requireProfile(auth), async (req, res, next) => {
    try {
      const { profile } = res.locals as AuthenticatedLocals;
      if (!profile) {
        throw new AppError('FORBIDDEN', 'User profile is not enrolled');
      }
      if (profile.role !== 'custodian') {
        throw new AppError('FORBIDDEN', 'Only custodian users can access their share');
      }

      const parsedId = uuidSchema.safeParse(req.params.id);
      if (!parsedId.success) {
        throw new AppError('VALIDATION', 'Invalid exam id', parsedId.error.flatten());
      }

      const share = await exams.getMyShare(parsedId.data, profile.id);
      if (!share) {
        throw new AppError('NOT_FOUND', 'Exam not found');
      }

      res.json({
        ok: true,
        data: share,
      });
    } catch (err) {
      next(err);
    }
  });
  // 15
  router.post('/exams/:id/my-share/claim', notImplementedHandler);
  // 16
  router.get('/beacon/exams/:id', notImplementedHandler);
  // 17
  router.post('/exams/:id/fallback/approvals', notImplementedHandler);
  // 18
  router.post('/exams/:id/releases', notImplementedHandler);
  // 19
  router.get(
    '/exams/:id/releases/mine',
    requireAuth(auth),
    requireProfile(auth),
    async (req, res, next) => {
      try {
        const { profile } = res.locals as AuthenticatedLocals;
        if (!profile) {
          throw new AppError('FORBIDDEN', 'User profile is not enrolled');
        }
        if (profile.role !== 'centre' && profile.role !== 'authority') {
          throw new AppError('FORBIDDEN', 'Only centre or authority users can view releases');
        }

        const parsedId = uuidSchema.safeParse(req.params.id);
        if (!parsedId.success) {
          throw new AppError('VALIDATION', 'Invalid exam id', parsedId.error.flatten());
        }

        const releases = await exams.getMyReleases(parsedId.data, profile.id);
        if (!releases) {
          throw new AppError('NOT_FOUND', 'Exam not found');
        }

        res.json({
          ok: true,
          data: releases,
        });
      } catch (err) {
        next(err);
      }
    }
  );
  // 20
  router.get(
    '/exams/:id/release-status',
    requireAuth(auth),
    requireProfile(auth),
    async (req, res, next) => {
      try {
        const parsedId = uuidSchema.safeParse(req.params.id);
        if (!parsedId.success) {
          throw new AppError('VALIDATION', 'Invalid exam id', parsedId.error.flatten());
        }

        const { profile } = res.locals as AuthenticatedLocals;
        if (!profile) {
          throw new AppError('FORBIDDEN', 'User profile is not enrolled');
        }

        const records = await exams.getExamReleaseStatusRecords(parsedId.data, profile.id);
        if (!records) {
          throw new AppError('NOT_FOUND', 'Exam not found');
        }

        const release = buildReleaseStatus(
          records.exam,
          records.custodians,
          records.releases,
          records.fallbackApprovalsCount,
          getNow().getTime()
        );

        res.json({
          ok: true,
          data: release,
        });
      } catch (err) {
        next(err);
      }
    }
  );
  // 21
  router.post('/exams/:id/runs', notImplementedHandler);
  // 22
  router.get(
    '/exams/:id/runs',
    requireAuth(auth),
    requireProfile(auth),
    async (req, res, next) => {
      try {
        const { profile } = res.locals as AuthenticatedLocals;
        if (!profile) {
          throw new AppError('FORBIDDEN', 'User profile is not enrolled');
        }
        if (profile.role !== 'centre' && profile.role !== 'authority') {
          throw new AppError('FORBIDDEN', 'Only centres or authorities can view print runs');
        }

        const parsedId = uuidSchema.safeParse(req.params.id);
        if (!parsedId.success) {
          throw new AppError('VALIDATION', 'Invalid exam id', parsedId.error.flatten());
        }

        const runs = await exams.getExamRuns(parsedId.data, profile.id, profile.role);
        if (!runs) {
          throw new AppError('NOT_FOUND', 'Exam not found');
        }

        res.json({
          ok: true,
          data: runs,
        });
      } catch (err) {
        next(err);
      }
    }
  );
  // 23
  router.get(
    '/exams/:id/custody',
    requireAuth(auth),
    requireProfile(auth),
    async (req, res, next) => {
      try {
        const parsedId = uuidSchema.safeParse(req.params.id);
        if (!parsedId.success) {
          throw new AppError('VALIDATION', 'Invalid exam id', parsedId.error.flatten());
        }

        const { profile } = res.locals as AuthenticatedLocals;
        if (!profile) {
          throw new AppError('FORBIDDEN', 'User profile is not enrolled');
        }

        const custody = await exams.getExamCustody(parsedId.data, profile.id);
        if (!custody) {
          throw new AppError('NOT_FOUND', 'Exam not found');
        }

        res.json({
          ok: true,
          data: custody,
        });
      } catch (err) {
        next(err);
      }
    }
  );
  // 24
  router.post('/exams/:id/custody', notImplementedHandler);
  // 25
  router.get('/exams/:id/custody/verify', notImplementedHandler);
  // 26
  router.post('/exams/:id/handoffs', notImplementedHandler);
  // 27
  router.get('/handoffs/:code', handoffLookupLimiter, async (req, res, next) => {
    try {
      const code = req.params.code;
      if (!BASE32_HANDOFF_CODE_RE.test(code)) {
        throw new AppError('VALIDATION', 'Invalid handoff code');
      }

      const handoff = await exams.getHandoffByCode(code);
      if (!handoff) {
        res.status(ERROR_CODES.NOT_FOUND).json({
          valid: false,
          message: 'Handoff code not found.',
        });
        return;
      }

      res.json({
        ok: true,
        data: handoff,
      });
    } catch (err) {
      next(err);
    }
  });
  // 28
  router.post('/handoffs/:code/accept', notImplementedHandler);
  // 29
  router.post('/exams/:id/attribute', notImplementedHandler);
  // 30
  router.post('/exams/:id/close', notImplementedHandler);
  // 31
  router.get('/public/exams/:id/commitment', async (req, res, next) => {
    try {
      const parsedId = uuidSchema.safeParse(req.params.id);
      if (!parsedId.success) {
        throw new AppError('VALIDATION', 'Invalid exam id', parsedId.error.flatten());
      }

      const commitment = await exams.getPublicCommitment(parsedId.data);
      if (!commitment) {
        throw new AppError('NOT_FOUND', 'Exam not found');
      }

      res.json({
        ok: true,
        data: commitment,
      });
    } catch (err) {
      next(err);
    }
  });
  // 32
  router.get('/public/exams/:id/reveal', async (req, res, next) => {
    try {
      const parsedId = uuidSchema.safeParse(req.params.id);
      if (!parsedId.success) {
        throw new AppError('VALIDATION', 'Invalid exam id', parsedId.error.flatten());
      }

      const reveal = await exams.getPublicReveal(parsedId.data);
      if (!reveal) {
        throw new AppError('NOT_FOUND', 'Exam not found');
      }

      res.json({
        ok: true,
        data: reveal,
      });
    } catch (err) {
      next(err);
    }
  });
  // 33
  router.post('/public/exams/:id/check-question', notImplementedHandler);
  // 34
  router.post(
    '/demo/exams/:id/tamper',
    requireAuth(auth),
    requireProfile(auth),
    async (req, res, next) => {
      try {
        const { profile } = res.locals as AuthenticatedLocals;
        if (!profile) {
          throw new AppError('FORBIDDEN', 'User profile is not enrolled');
        }
        if (profile.role !== 'authority') {
          throw new AppError('FORBIDDEN', 'Only authority users can use demo routes');
        }
        if (!demoMode) {
          throw new AppError('DEMO_DISABLED', 'Demo mode is disabled');
        }

        const parsedId = uuidSchema.safeParse(req.params.id);
        if (!parsedId.success) {
          throw new AppError('VALIDATION', 'Invalid exam id', parsedId.error.flatten());
        }

        const parsedBody = demoTamperRequestSchema.safeParse(req.body);
        if (!parsedBody.success) {
          throw new AppError('VALIDATION', 'Invalid request body', parsedBody.error.flatten());
        }

        const result = await exams.tamperDemoCustody(parsedId.data, parsedBody.data);
        if (!result) {
          throw new AppError('NOT_FOUND', 'Exam not found');
        }

        res.json({
          ok: true,
          data: result,
        });
      } catch (err) {
        next(err);
      }
    }
  );
  // 35
  router.post(
    '/demo/exams/:id/restore',
    requireAuth(auth),
    requireProfile(auth),
    async (req, res, next) => {
      try {
        const { profile } = res.locals as AuthenticatedLocals;
        if (!profile) {
          throw new AppError('FORBIDDEN', 'User profile is not enrolled');
        }
        if (profile.role !== 'authority') {
          throw new AppError('FORBIDDEN', 'Only authority users can use demo routes');
        }
        if (!demoMode) {
          throw new AppError('DEMO_DISABLED', 'Demo mode is disabled');
        }

        const parsedId = uuidSchema.safeParse(req.params.id);
        if (!parsedId.success) {
          throw new AppError('VALIDATION', 'Invalid exam id', parsedId.error.flatten());
        }

        const result = await exams.restoreDemoCustody(parsedId.data);
        if (!result) {
          throw new AppError('NOT_FOUND', 'Exam not found');
        }

        res.json({
          ok: true,
          data: result,
        });
      } catch (err) {
        next(err);
      }
    }
  );
  // 36
  router.post(
    '/demo/exams/:id/set-release-in',
    requireAuth(auth),
    requireProfile(auth),
    async (req, res, next) => {
      try {
        const { profile } = res.locals as AuthenticatedLocals;
        if (!profile) {
          throw new AppError('FORBIDDEN', 'User profile is not enrolled');
        }
        if (profile.role !== 'authority') {
          throw new AppError('FORBIDDEN', 'Only authority users can use demo routes');
        }
        if (!demoMode) {
          throw new AppError('DEMO_DISABLED', 'Demo mode is disabled');
        }

        const parsedId = uuidSchema.safeParse(req.params.id);
        if (!parsedId.success) {
          throw new AppError('VALIDATION', 'Invalid exam id', parsedId.error.flatten());
        }

        const parsedBody = demoSetReleaseInRequestSchema.safeParse(req.body);
        if (!parsedBody.success) {
          throw new AppError('VALIDATION', 'Invalid request body', parsedBody.error.flatten());
        }

        const newReleaseAt = new Date(
          getNow().getTime() + parsedBody.data.seconds * 1000
        ).toISOString();

        const updated = await exams.setDemoReleaseAt(parsedId.data, newReleaseAt);
        if (!updated) {
          throw new AppError('NOT_FOUND', 'Exam not found');
        }

        res.json({
          ok: true,
          data: updated,
        });
      } catch (err) {
        next(err);
      }
    }
  );
  // 37
  router.get('/exams/:id/mission', notImplementedHandler);
  // 38
  router.post('/exams/:id/offline-kit', notImplementedHandler);
  // 39
  router.post('/exams/:id/runs/confirm', notImplementedHandler);
  // 40
  router.post('/exams/:id/attribute-token', notImplementedHandler);
  // 41
  router.get('/public/copies/:token', publicCopiesLimiter, async (req, res, next) => {
    try {
      const status = await exams.getPublicCopyStatus(req.params.token);
      res.json({
        ok: true,
        data: status,
      });
    } catch (err) {
      next(err);
    }
  });
  // 42
  router.post('/me/telegram/link', notImplementedHandler);
  // 43
  router.delete('/me/telegram', notImplementedHandler);
  // 44
  router.post('/demo/exams/:id/alert-test', notImplementedHandler);

  return router;
}
