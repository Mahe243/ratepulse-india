import { describe, expect, it } from 'vitest';
import { createApp } from '../../src/server/app';

describe('Worker API contract & security boundaries', () => {
  const app = createApp();

  it('returns health status with security headers without leaking internal DB flags', async () => {
    const res = await app.request('/api/v1/health', {}, {});
    expect(res.status).toBe(200);
    expect(res.headers.get('X-Content-Type-Options')).toBe('nosniff');
    expect(res.headers.get('X-Frame-Options')).toBe('DENY');
    const json = (await res.json()) as { ok: boolean; status: string };
    expect(json.ok).toBe(true);
    expect(json.status).toBe('degraded');
  });

  it('returns NO_DATA_YET overview when DB is not configured', async () => {
    const res = await app.request('/api/v1/overview', {}, {});
    expect(res.status).toBe(200);
    const json = (await res.json()) as {
      dataStatus: { status: string };
      recentAnnouncements: unknown[];
    };
    expect(json.dataStatus.status).toBe('NO_DATA_YET');
    expect(json.recentAnnouncements).toEqual([]);
  });

  it('fails closed on admin endpoints when ADMIN_API_TOKEN is missing or wrong', async () => {
    const resMissing = await app.request('/api/v1/admin/ingest', { method: 'POST' }, {});
    expect(resMissing.status).toBe(503);

    const resWrong = await app.request(
      '/api/v1/admin/ingest',
      {
        method: 'POST',
        headers: { Authorization: 'Bearer wrong-token' },
      },
      { ADMIN_API_TOKEN: 'super-secret-token' },
    );
    expect(resWrong.status).toBe(401);

    const analyticsUnauth = await app.request(
      '/api/v1/admin/analytics',
      { method: 'GET' },
      { ADMIN_API_TOKEN: 'super-secret-token' },
    );
    expect(analyticsUnauth.status).toBe(401);
  });

  it('validates query params on lending rates endpoint', async () => {
    const res = await app.request('/api/v1/rates/lending?loanCategory=invalid_cat', {}, {});
    expect(res.status).toBe(400);
  });
});
