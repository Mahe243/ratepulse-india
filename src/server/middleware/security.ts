import type { Context, Next } from 'hono';
import type { WorkerEnv } from '../types';

export async function securityHeaders(c: Context, next: Next) {
  await next();
  c.header('X-Content-Type-Options', 'nosniff');
  c.header('X-Frame-Options', 'DENY');
  c.header('Referrer-Policy', 'strict-origin-when-cross-origin');
  c.header('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
}

async function sha256Bytes(input: string): Promise<Uint8Array> {
  const data = new TextEncoder().encode(input);
  const digest = await crypto.subtle.digest('SHA-256', data);
  return new Uint8Array(digest);
}

/**
 * Constant-time comparison of two strings via SHA-256 digests so lengths are never leaked.
 */
export async function constantTimeEquals(a: string, b: string): Promise<boolean> {
  const [hashA, hashB] = await Promise.all([sha256Bytes(a), sha256Bytes(b)]);
  if (hashA.length !== hashB.length) return false;
  let diff = 0;
  for (let i = 0; i < hashA.length; i++) {
    diff |= hashA[i]! ^ hashB[i]!;
  }
  return diff === 0;
}

export async function requireAdminAuth(
  c: Context<{ Bindings: WorkerEnv }>,
  next: Next,
) {
  const configuredToken = c.env.ADMIN_API_TOKEN;
  if (!configuredToken) {
    return c.json(
      { error: 'Administrative endpoints are disabled: ADMIN_API_TOKEN is not configured.' },
      503,
    );
  }

  const authHeader = c.req.header('Authorization') ?? '';
  const match = /^Bearer\s+(.+)$/i.exec(authHeader);
  if (!match?.[1]) {
    return c.json({ error: 'Unauthorized' }, 401);
  }

  const valid = await constantTimeEquals(match[1], configuredToken);
  if (!valid) {
    return c.json({ error: 'Unauthorized' }, 401);
  }

  return next();
}

export async function hashClientIp(ip: string): Promise<string> {
  const daySalt = new Date().toISOString().slice(0, 10);
  const bytes = await sha256Bytes(`${ip}::${daySalt}`);
  return Array.from(bytes)
    .map((b) => b.toString(16).padStart(2, '0'))
    .join('');
}
