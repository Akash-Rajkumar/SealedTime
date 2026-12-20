import { describe, expect, it } from 'vitest';
import request from 'supertest';
import routesContract from '../../../packages/contracts/routes.json' with { type: 'json' };
import { createApp, listRegisteredRoutes } from '../src/app.js';

describe('API P0 skeleton', () => {
  const app = createApp();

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

  it('unimplemented routes return 501 NOT_IMPLEMENTED in standard envelope', async () => {
    const res = await request(app).get('/api/v1/system/keys');
    expect(res.status).toBe(501);
    expect(res.body).toEqual({
      ok: false,
      error: {
        code: 'NOT_IMPLEMENTED',
        message: 'This endpoint is not implemented yet.',
      },
    });
  });
});
