import { describe, expect, it } from 'vitest';
import request from 'supertest';
import nacl from 'tweetnacl';
import type { Profile } from '@sealedtime/contracts';
import routesContract from '../../../packages/contracts/routes.json' with { type: 'json' };
import { createApp, listRegisteredRoutes } from '../src/app.js';
import { getSystemPublicKeys } from '../src/lib/keys.js';
import { mapProfileRow, type ApiAuthAdapter } from '../src/lib/supabase.js';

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

function makeAuthAdapter(profiles: Record<string, Profile> = {}): ApiAuthAdapter {
  return {
    async getUserIdFromToken(token: string): Promise<string | null> {
      if (token === 'valid-enrolled') return sampleProfile.id;
      if (token === 'valid-unenrolled') return '00000000-0000-4000-8000-000000000099';
      return null;
    },
    async getProfileById(userId: string): Promise<Profile | null> {
      return profiles[userId] ?? null;
    },
  };
}

describe('API P1 foundations & route contract', () => {
  const beaconKp = nacl.sign.keyPair();
  const logKp = nacl.sign.keyPair();
  const beaconSecretB64 = Buffer.from(beaconKp.secretKey).toString('base64');
  const logSecretB64 = Buffer.from(logKp.secretKey).toString('base64');

  const app = createApp({
    authAdapter: makeAuthAdapter({ [sampleProfile.id]: sampleProfile }),
    getSystemKeys: () => getSystemPublicKeys(beaconSecretB64, logSecretB64),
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
    const res = await request(app).post('/api/v1/enroll').send({});
    expect(res.status).toBe(501);
    expect(res.body).toEqual({
      ok: false,
      error: {
        code: 'NOT_IMPLEMENTED',
        message: 'This endpoint is not implemented yet.',
      },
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
