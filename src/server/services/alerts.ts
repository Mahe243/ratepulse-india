import { and, desc, eq } from 'drizzle-orm';
import type { Database } from '../../db';
import { auditLogs, institutions, lendingRates, rbiPolicyEvents, sourceChecks } from '../../db/schema';

export interface MonitoringAlert {
  code: 'CONSECUTIVE_SOURCE_FAILURE' | 'STALE_REPO_LINKED_48H' | 'CRON_STALLED_12H';
  severity: 'warning' | 'critical';
  institutionSlug?: string;
  message: string;
}

export async function evaluateMonitoringAlerts(db: Database): Promise<MonitoringAlert[]> {
  const alerts: MonitoringAlert[] = [];

  // 1. Check if cron execution has stopped for > 12 hours
  const [lastCron] = await db
    .select({ createdAt: auditLogs.createdAt })
    .from(auditLogs)
    .where(eq(auditLogs.action, 'scheduled_ingestion_run'))
    .orderBy(desc(auditLogs.createdAt))
    .limit(1);

  if (lastCron && Date.now() - lastCron.createdAt.getTime() > 12 * 60 * 60 * 1000) {
    alerts.push({
      code: 'CRON_STALLED_12H',
      severity: 'critical',
      message: `Scheduled monitoring has not run since ${lastCron.createdAt.toISOString()}.`,
    });
  }

  // 2. Check consecutive failures per bank source
  const allBanks = await db.select().from(institutions);
  for (const bank of allBanks) {
    const recentChecks = await db
      .select({ status: sourceChecks.status, sourceName: sourceChecks.sourceName })
      .from(sourceChecks)
      .where(and(eq(sourceChecks.institutionId, bank.id)))
      .orderBy(desc(sourceChecks.checkedAt))
      .limit(2);

    if (
      recentChecks.length === 2 &&
      recentChecks[0]!.status === 'failed' &&
      recentChecks[1]!.status === 'failed'
    ) {
      alerts.push({
        code: 'CONSECUTIVE_SOURCE_FAILURE',
        severity: 'warning',
        institutionSlug: bank.slug,
        message: `${bank.shortName} (${recentChecks[0]!.sourceName}) failed two consecutive source checks.`,
      });
    }
  }

  // 3. Check repo-linked rows still stale 48h after latest RBI event
  const [latestRbi] = await db
    .select()
    .from(rbiPolicyEvents)
    .orderBy(desc(rbiPolicyEvents.announcementDate))
    .limit(1);

  if (latestRbi) {
    const rbiAgeMs = Date.now() - new Date(latestRbi.announcementDate).getTime();
    if (rbiAgeMs > 48 * 60 * 60 * 1000) {
      const repoRows = await db
        .select({
          benchmarkLinkedRepoRate: lendingRates.benchmarkLinkedRepoRate,
          institutionSlug: institutions.slug,
          institutionShortName: institutions.shortName,
        })
        .from(lendingRates)
        .innerJoin(institutions, eq(lendingRates.institutionId, institutions.id))
        .where(eq(lendingRates.isRepoLinked, true));

      for (const row of repoRows) {
        if (
          row.benchmarkLinkedRepoRate !== null &&
          Math.abs(Number(row.benchmarkLinkedRepoRate) - Number(latestRbi.repoRate)) > 0.001
        ) {
          alerts.push({
            code: 'STALE_REPO_LINKED_48H',
            severity: 'warning',
            institutionSlug: row.institutionSlug,
            message: `${row.institutionShortName} repo-linked rate page still reflects ${Number(row.benchmarkLinkedRepoRate).toFixed(2)}% >48h after RBI's ${latestRbi.announcementDate} move to ${Number(latestRbi.repoRate).toFixed(2)}%.`,
          });
        }
      }
    }
  }

  return alerts;
}
