import { sql } from 'drizzle-orm';
import type { Database } from '../../db';
import { pageVisits } from '../../db/schema';
import { hashClientIp } from '../middleware/security';

const BOT_UA_REGEX = /bot|crawler|spider|slurp|bingpreview|headless|curl|wget|python-requests/i;

export function isLikelyBot(userAgent: string | null): boolean {
  if (!userAgent) return false;
  return BOT_UA_REGEX.test(userAgent);
}

export async function recordPageVisit(
  db: Database,
  opts: { path: string; ip: string; userAgent: string | null },
): Promise<void> {
  if (isLikelyBot(opts.userAgent)) return;
  const visitDate = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const visitorHash = await hashClientIp(opts.ip);

  await db.insert(pageVisits).values({
    visitDate,
    path: opts.path.slice(0, 120),
    visitorHash,
  });
}

export interface AdminAnalyticsSummary {
  today: { uniqueVisitors: number; pageViews: number };
  last7Days: { uniqueVisitors: number; pageViews: number };
  allTime: { uniqueVisitors: number; pageViews: number };
  topPages: Array<{ path: string; views: number }>;
  dailyTrend: Array<{ date: string; uniqueVisitors: number; pageViews: number }>;
}

export async function getAdminAnalytics(db: Database): Promise<AdminAnalyticsSummary> {
  const todayIst = new Date().toLocaleDateString('en-CA', { timeZone: 'Asia/Kolkata' });
  const sevenDaysAgo = new Date(Date.now() - 6 * 24 * 60 * 60 * 1000).toLocaleDateString(
    'en-CA',
    { timeZone: 'Asia/Kolkata' },
  );
  const fourteenDaysAgo = new Date(Date.now() - 13 * 24 * 60 * 60 * 1000).toLocaleDateString(
    'en-CA',
    { timeZone: 'Asia/Kolkata' },
  );

  const [todayRes, weekRes, allRes, topRes, trendRes] = await Promise.all([
    db
      .select({
        uniqueVisitors: sql<number>`count(distinct ${pageVisits.visitorHash})::int`,
        pageViews: sql<number>`count(*)::int`,
      })
      .from(pageVisits)
      .where(sql`${pageVisits.visitDate} = ${todayIst}`),
    db
      .select({
        uniqueVisitors: sql<number>`count(distinct ${pageVisits.visitorHash})::int`,
        pageViews: sql<number>`count(*)::int`,
      })
      .from(pageVisits)
      .where(sql`${pageVisits.visitDate} >= ${sevenDaysAgo}`),
    db
      .select({
        uniqueVisitors: sql<number>`count(distinct ${pageVisits.visitorHash})::int`,
        pageViews: sql<number>`count(*)::int`,
      })
      .from(pageVisits),
    db
      .select({
        path: pageVisits.path,
        views: sql<number>`count(*)::int`,
      })
      .from(pageVisits)
      .groupBy(pageVisits.path)
      .orderBy(sql`count(*) desc`)
      .limit(10),
    db
      .select({
        date: pageVisits.visitDate,
        uniqueVisitors: sql<number>`count(distinct ${pageVisits.visitorHash})::int`,
        pageViews: sql<number>`count(*)::int`,
      })
      .from(pageVisits)
      .where(sql`${pageVisits.visitDate} >= ${fourteenDaysAgo}`)
      .groupBy(pageVisits.visitDate)
      .orderBy(sql`${pageVisits.visitDate} desc`),
  ]);

  return {
    today: todayRes[0] ?? { uniqueVisitors: 0, pageViews: 0 },
    last7Days: weekRes[0] ?? { uniqueVisitors: 0, pageViews: 0 },
    allTime: allRes[0] ?? { uniqueVisitors: 0, pageViews: 0 },
    topPages: topRes,
    dailyTrend: trendRes.map((r) => ({
      date: String(r.date),
      uniqueVisitors: r.uniqueVisitors,
      pageViews: r.pageViews,
    })),
  };
}
