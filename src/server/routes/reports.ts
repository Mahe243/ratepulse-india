import { and, desc, eq, gte, ne } from 'drizzle-orm';
import { Hono } from 'hono';
import { createDb } from '../../db';
import { borrowerReports, institutions } from '../../db/schema';
import { borrowerReportInputSchema } from '../../domain/validation/schemas';
import { hashClientIp } from '../middleware/security';
import type { WorkerEnv } from '../types';

export const reportRoutes = new Hono<{ Bindings: WorkerEnv }>();

reportRoutes.get('/', async (c) => {
  if (!c.env.DATABASE_URL) {
    return c.json({ dbConnected: false, reports: [] });
  }

  const db = createDb(c.env.DATABASE_URL);
  const rows = await db
    .select({
      id: borrowerReports.id,
      reportType: borrowerReports.reportType,
      productCategory: borrowerReports.productCategory,
      benchmarkType: borrowerReports.benchmarkType,
      previousRate: borrowerReports.previousRate,
      revisedRate: borrowerReports.revisedRate,
      effectiveDate: borrowerReports.effectiveDate,
      supportingUrl: borrowerReports.supportingUrl,
      notes: borrowerReports.notes,
      status: borrowerReports.status,
      createdAt: borrowerReports.createdAt,
      institutionName: institutions.name,
      institutionShortName: institutions.shortName,
      institutionSlug: institutions.slug,
    })
    .from(borrowerReports)
    .innerJoin(institutions, eq(borrowerReports.institutionId, institutions.id))
    .where(ne(borrowerReports.status, 'rejected'))
    .orderBy(desc(borrowerReports.createdAt))
    .limit(25);

  return c.json({ dbConnected: true, reports: rows });
});

reportRoutes.post('/', async (c) => {
  if (!c.env.DATABASE_URL) {
    return c.json({ error: 'Database is not configured.' }, 503);
  }

  let body: unknown;
  try {
    body = await c.req.json();
  } catch {
    return c.json({ error: 'Invalid JSON request body.' }, 400);
  }

  const parsed = borrowerReportInputSchema.safeParse(body);
  if (!parsed.success) {
    return c.json(
      {
        error: 'Validation failed. Please review the highlighted fields.',
        details: parsed.error.flatten(),
      },
      400,
    );
  }

  // Verify Cloudflare Turnstile token when TURNSTILE_SECRET_KEY is configured
  if (c.env.TURNSTILE_SECRET_KEY) {
    const token =
      typeof body === 'object' && body !== null && 'turnstileToken' in body
        ? String((body as { turnstileToken?: unknown }).turnstileToken ?? '')
        : '';
    if (!token) {
      return c.json({ error: 'Verification challenge is required.' }, 400);
    }
    const verifyRes = await fetch('https://challenges.cloudflare.com/turnstile/v0/siteverify', {
      method: 'POST',
      headers: { 'Content-Type': 'application/x-www-form-urlencoded' },
      body: new URLSearchParams({
        secret: c.env.TURNSTILE_SECRET_KEY,
        response: token,
      }),
    });
    const verifyJson = (await verifyRes.json()) as { success?: boolean };
    if (!verifyJson.success) {
      return c.json({ error: 'Verification challenge failed. Please try again.' }, 403);
    }
  }

  const db = createDb(c.env.DATABASE_URL);
  const clientIp = c.req.header('CF-Connecting-IP') ?? c.req.header('X-Forwarded-For') ?? 'unknown';
  const clientHash = await hashClientIp(clientIp);

  // Rate limit: max 5 submissions per hour per hashed client IP
  const oneHourAgo = new Date(Date.now() - 60 * 60 * 1000);
  const recentByClient = await db
    .select({ id: borrowerReports.id })
    .from(borrowerReports)
    .where(
      and(
        eq(borrowerReports.clientHash, clientHash),
        gte(borrowerReports.createdAt, oneHourAgo),
      ),
    );

  if (recentByClient.length >= 5) {
    return c.json(
      { error: 'Rate limit exceeded. Please wait before submitting another report.' },
      429,
    );
  }

  // Verify institution exists
  const [inst] = await db
    .select({ id: institutions.id })
    .from(institutions)
    .where(eq(institutions.id, parsed.data.institutionId))
    .limit(1);

  if (!inst) {
    return c.json({ error: 'Selected institution was not found.' }, 404);
  }

  // Duplicate check within 24 hours
  const oneDayAgo = new Date(Date.now() - 24 * 60 * 60 * 1000);
  const existingDup = await db
    .select({ id: borrowerReports.id })
    .from(borrowerReports)
    .where(
      and(
        eq(borrowerReports.institutionId, parsed.data.institutionId),
        eq(borrowerReports.productCategory, parsed.data.productCategory),
        eq(borrowerReports.previousRate, parsed.data.previousRate.toFixed(3)),
        eq(borrowerReports.revisedRate, parsed.data.revisedRate.toFixed(3)),
        eq(borrowerReports.effectiveDate, parsed.data.effectiveDate),
        gte(borrowerReports.createdAt, oneDayAgo),
      ),
    )
    .limit(1);

  if (existingDup.length > 0) {
    return c.json(
      { error: 'A matching rate revision report was already submitted recently.' },
      409,
    );
  }

  const [created] = await db
    .insert(borrowerReports)
    .values({
      institutionId: parsed.data.institutionId,
      reportType: parsed.data.reportType,
      productCategory: parsed.data.productCategory,
      benchmarkType: parsed.data.benchmarkType ?? null,
      previousRate: parsed.data.previousRate.toFixed(3),
      revisedRate: parsed.data.revisedRate.toFixed(3),
      effectiveDate: parsed.data.effectiveDate,
      supportingUrl: parsed.data.supportingUrl || null,
      notes: parsed.data.notes || null,
      clientHash,
      status: 'borrower_reported',
    })
    .returning({
      id: borrowerReports.id,
      status: borrowerReports.status,
      createdAt: borrowerReports.createdAt,
    });

  return c.json(
    {
      message: 'Report submitted. It is tagged as Borrower Reported and awaits verification.',
      report: created,
    },
    201,
  );
});
