import { createDb } from '../db';
import { auditLogs } from '../db/schema';
import { createApp } from './app';
import { runBankPageMonitor } from './ingestion/bankMonitor';
import { runBseAnnouncementMonitor } from './ingestion/bseMonitor';
import { runIngestionPipeline } from './ingestion/pipeline';
import { recordPageVisit } from './services/analytics';
import type { WorkerEnv } from './types';

const app = createApp();

function withSecurityHeaders(response: Response): Response {
  const headers = new Headers(response.headers);
  headers.set('Strict-Transport-Security', 'max-age=31536000; includeSubDomains');
  headers.set('X-Content-Type-Options', 'nosniff');
  headers.set('X-Frame-Options', 'DENY');
  headers.set('Referrer-Policy', 'strict-origin-when-cross-origin');
  headers.set('Permissions-Policy', 'camera=(), microphone=(), geolocation=()');
  headers.set(
    'Content-Security-Policy',
    "default-src 'self'; script-src 'self'; style-src 'self' 'unsafe-inline'; img-src 'self' data:; connect-src 'self'; frame-ancestors 'none'; base-uri 'self'",
  );
  return new Response(response.body, {
    status: response.status,
    statusText: response.statusText,
    headers,
  });
}

function getRouteSeoMeta(pathname: string, origin: string) {
  const map: Record<string, { title: string; description: string }> = {
    '/': {
      title: 'RatePulse India: RBI Policy, Bank Rates & Personal Financial Impact',
      description: 'Understand what RBI changes, track how Indian banks respond, and discover how rate revisions affect your EMI and FD maturity.',
    },
    '/transmission': {
      title: 'RBI-to-Bank Transmission Board | RatePulse India',
      description: 'Track which Indian banks have passed on the latest RBI repo rate decision and calculate your EMI impact.',
    },
    '/rbi-policy': {
      title: 'RBI Monetary Policy Timeline | RatePulse India',
      description: 'Chronological record of Reserve Bank of India MPC policy rate decisions with official sources.',
    },
    '/bank-rates': {
      title: 'Bank Lending Rate Tracker | RatePulse India',
      description: 'Compare verified EBLR, RLLR, and 1-Year MCLR benchmarks across major Indian banks.',
    },
    '/deposits': {
      title: 'Deposit Rate Tracker (FD & Savings) | RatePulse India',
      description: 'Compare verified Fixed Deposit and Senior Citizen FD rates across monitored Indian banks.',
    },
    '/calculators/loan': {
      title: 'Loan EMI Impact Calculator | RatePulse India',
      description: 'Model how RBI and bank benchmark rate changes affect your monthly EMI or remaining loan tenure.',
    },
    '/calculators/fd': {
      title: 'FD & Savings Interest Calculator | RatePulse India',
      description: 'Calculate Fixed Deposit maturity and Savings Account interest with Indian compounding conventions.',
    },
    '/methodology': {
      title: 'Methodology & Verification | RatePulse India',
      description: 'How RatePulse India collects, verifies, and calculates Indian interest rate data.',
    },
  };

  const meta = map[pathname] ?? {
    title: 'RatePulse India: RBI Policy, Bank Rates & Personal Financial Impact',
    description: 'Track RBI monetary policy decisions and verified Indian bank lending & deposit rates.',
  };
  const canonical = `${origin}${pathname}`;
  const jsonLd = JSON.stringify([
    {
      '@context': 'https://schema.org',
      '@type': 'Organization',
      name: 'RatePulse India',
      url: origin,
    },
    {
      '@context': 'https://schema.org',
      '@type': 'Dataset',
      name: 'RatePulse India RBI & Bank Interest Rate Dataset',
      description: meta.description,
      url: canonical,
      license: 'https://creativecommons.org/licenses/by/4.0/',
    },
  ]);

  return { ...meta, canonical, jsonLd };
}

export default {
  async fetch(request: Request, env: WorkerEnv, ctx: ExecutionContext): Promise<Response> {
    const url = new URL(request.url);

    if (url.pathname === '/robots.txt') {
      const body = `User-agent: *\nAllow: /\nDisallow: /api/v1/admin/\nSitemap: ${url.origin}/sitemap.xml\n`;
      return withSecurityHeaders(
        new Response(body, {
          status: 200,
          headers: { 'Content-Type': 'text/plain; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
        }),
      );
    }

    if (url.pathname === '/sitemap.xml') {
      const routes = [
        '/',
        '/transmission',
        '/rbi-policy',
        '/bank-rates',
        '/calculators/loan',
        '/deposits',
        '/calculators/fd',
        '/methodology',
        '/report',
        '/banks/sbi',
        '/banks/bank-of-baroda',
        '/banks/punjab-national-bank',
        '/banks/hdfc-bank',
        '/banks/canara-bank',
        '/banks/icici-bank',
        '/banks/axis-bank',
        '/banks/kotak-mahindra-bank',
      ];
      const today = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
      const urlsXml = routes
        .map((r) => `  <url><loc>${url.origin}${r}</loc><lastmod>${today}</lastmod><changefreq>daily</changefreq></url>`)
        .join('\n');
      const xml = `<?xml version="1.0" encoding="UTF-8"?>\n<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">\n${urlsXml}\n</urlset>\n`;
      return withSecurityHeaders(
        new Response(xml, {
          status: 200,
          headers: { 'Content-Type': 'application/xml; charset=utf-8', 'Cache-Control': 'public, max-age=3600' },
        }),
      );
    }

    if (url.pathname.startsWith('/api/')) {
      return app.fetch(request, env, ctx);
    }

    if (env.ASSETS) {
      const assetRes = await env.ASSETS.fetch(request);
      const isStaticAsset = url.pathname.startsWith('/assets/') || url.pathname.includes('.');
      const knownRoutes = new Set([
        '/',
        '/transmission',
        '/rbi-policy',
        '/bank-rates',
        '/calculators/loan',
        '/calculators/fd',
        '/deposits',
        '/methodology',
        '/report',
        '/admin/review',
      ]);
      const isKnownRoute =
        knownRoutes.has(url.pathname) ||
        url.pathname.startsWith('/announcements/') ||
        url.pathname.startsWith('/banks/');

      if (!isStaticAsset && isKnownRoute && assetRes.headers.get('content-type')?.includes('text/html')) {
        if (env.DATABASE_URL && !url.pathname.startsWith('/admin')) {
          const clientIp =
            request.headers.get('CF-Connecting-IP') ??
            request.headers.get('X-Forwarded-For') ??
            'unknown';
          ctx.waitUntil(
            recordPageVisit(createDb(env.DATABASE_URL), {
              path: url.pathname,
              ip: clientIp,
              userAgent: request.headers.get('User-Agent'),
            }).catch(() => {}),
          );
        }
        const html = await assetRes.text();
        const seo = getRouteSeoMeta(url.pathname, url.origin);
        const enriched = html
          .replace(/<title>[\s\S]*?<\/title>/, `<title>${seo.title}</title>`)
          .replace(
            '</head>',
            `<link rel="canonical" href="${seo.canonical}" />\n<script type="application/ld+json">${seo.jsonLd}</script>\n</head>`,
          );
        return withSecurityHeaders(
          new Response(enriched, { status: 200, headers: assetRes.headers }),
        );
      }

      if (!isStaticAsset && !isKnownRoute) {
        return withSecurityHeaders(
          new Response(assetRes.body, {
            status: 404,
            statusText: 'Not Found',
            headers: assetRes.headers,
          }),
        );
      }
      return withSecurityHeaders(assetRes);
    }

    return app.fetch(request, env, ctx);
  },

  async scheduled(_controller: ScheduledController, env: WorkerEnv, ctx: ExecutionContext): Promise<void> {
    if (!env.DATABASE_URL) {
      console.warn('Cron skipped: DATABASE_URL is not configured.');
      return;
    }

    const db = createDb(env.DATABASE_URL);
    ctx.waitUntil(
      (async () => {
        const [summary, bankSummary, bseSummary] = await Promise.all([
          runIngestionPipeline(db),
          runBankPageMonitor(db),
          runBseAnnouncementMonitor(db),
        ]);
        await db.insert(auditLogs).values({
          actor: 'cron_worker',
          action: 'scheduled_ingestion_run',
          targetTable: 'source_checks',
          reason: `RSS: ${summary.totalIngested}, Banks: ${bankSummary.succeeded}/${bankSummary.checked}, BSE queued: ${bseSummary.queued}.`,
        });
      })(),
    );
  },
};
