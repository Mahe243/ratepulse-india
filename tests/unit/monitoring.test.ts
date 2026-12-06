import { describe, expect, it, vi } from 'vitest';
import { runBankPageMonitor } from '../../src/server/ingestion/bankMonitor';

function createMockDb(prevHash: string | null = null, recentRun = false) {
  const insertedChecks: Array<Record<string, unknown>> = [];
  const insertedSnapshots: Array<Record<string, unknown>> = [];
  const insertedMonitors: Array<Record<string, unknown>> = [];
  const insertedAnnouncements: Array<Record<string, unknown>> = [];

  const mockDb = {
    select: () => ({
      from: (table: unknown) => {
        const chain: Record<string, unknown> = {
          where: () => chain,
          orderBy: () => chain,
          limit: async () => {
            if (table && typeof table === 'object' && 'action' in (table as Record<string, unknown>)) {
              return recentRun ? [{ createdAt: new Date() }] : [];
            }
            if (table && typeof table === 'object' && 'sourceName' in (table as Record<string, unknown>)) {
              return prevHash ? [{ contentHash: prevHash }] : [];
            }
            return [];
          },
          then: (resolve: (v: unknown[]) => void) =>
            resolve([{ id: 'inst-1', slug: 'sbi', name: 'State Bank of India', shortName: 'SBI' }]),
        };
        return chain;
      },
    }),
    insert: (table: unknown) => ({
      values: (val: Record<string, unknown>) => {
        if (table && typeof table === 'object' && 'retrievalStatus' in (table as Record<string, unknown>)) {
          insertedSnapshots.push(val);
        } else if (table && typeof table === 'object' && 'monitoringEnabled' in (table as Record<string, unknown>) || (table && typeof table === 'object' && 'lastAttemptedAt' in (table as Record<string, unknown>))) {
          insertedMonitors.push(val);
        } else if (table && typeof table === 'object' && 'sourceName' in (table as Record<string, unknown>)) {
          insertedChecks.push(val);
        } else if (table && typeof table === 'object' && 'verificationStatus' in (table as Record<string, unknown>)) {
          insertedAnnouncements.push(val);
        }
        return {
          returning: async () => [{ id: 'new-id-1' }],
          onConflictDoUpdate: async () => [],
        };
      },
    }),
  };

  return {
    mockDb: mockDb as unknown as Parameters<typeof runBankPageMonitor>[0],
    insertedChecks,
    insertedSnapshots,
    insertedMonitors,
    insertedAnnouncements,
  };
}

describe('Automated bank-page monitor (Phase 2 & Phase 6)', () => {
  it('handles HTTP 403 without retrying and does not update lastSuccessfulAt', async () => {
    const { mockDb, insertedChecks, insertedSnapshots, insertedMonitors } = createMockDb();
    const fetch403 = vi.fn().mockResolvedValue(new Response('Forbidden', { status: 403 }));

    const summary = await runBankPageMonitor(
      mockDb,
      [
        {
          institutionSlug: 'sbi',
          productCategory: 'home_loan',
          sourceType: 'rate_card',
          sourceName: 'SBI EBLR',
          sourceUrl: 'https://sbi.bank.in/eblr',
        },
      ],
      { force: true, fetcher: fetch403 as unknown as typeof fetch },
    );

    expect(fetch403).toHaveBeenCalledTimes(1); // never retries 403
    expect(summary.failed).toBe(1);
    expect(insertedChecks[0]?.status).toBe('failed');
    expect(insertedSnapshots[0]?.retrievalStatus).toBe('failed');
    expect(insertedMonitors[0]?.lastSuccessfulAt).toBeUndefined();
  });

  it('handles HTTP 429 without retrying', async () => {
    const { mockDb, insertedChecks } = createMockDb();
    const fetch429 = vi.fn().mockResolvedValue(new Response('Too Many Requests', { status: 429 }));

    const summary = await runBankPageMonitor(
      mockDb,
      [
        {
          institutionSlug: 'sbi',
          productCategory: 'home_loan',
          sourceType: 'rate_card',
          sourceName: 'SBI EBLR',
          sourceUrl: 'https://sbi.bank.in/eblr',
        },
      ],
      { force: true, fetcher: fetch429 as unknown as typeof fetch },
    );

    expect(fetch429).toHaveBeenCalledTimes(1);
    expect(summary.failed).toBe(1);
    expect(String(insertedChecks[0]?.errorMessage)).toContain('429');
  });

  it('handles network timeout cleanly', async () => {
    const { mockDb, insertedChecks } = createMockDb();
    const fetchTimeout = vi.fn().mockRejectedValue(new Error('The operation timed out'));

    const summary = await runBankPageMonitor(
      mockDb,
      [
        {
          institutionSlug: 'sbi',
          productCategory: 'home_loan',
          sourceType: 'rate_card',
          sourceName: 'SBI EBLR',
          sourceUrl: 'https://sbi.bank.in/eblr',
        },
      ],
      { force: true, fetcher: fetchTimeout as unknown as typeof fetch },
    );

    expect(summary.failed).toBe(1);
    expect(String(insertedChecks[0]?.errorMessage)).toContain('timed out');
  });

  it('queues awaiting_verification candidate when page hash changes without auto-verifying', async () => {
    const { mockDb, insertedChecks, insertedSnapshots, insertedAnnouncements } = createMockDb('old-hash-value');
    const changedFetch = vi
      .fn()
      .mockResolvedValue(new Response('<html><body>New EBLR 8.65%</body></html>', { status: 200 }));

    const summary = await runBankPageMonitor(
      mockDb,
      [
        {
          institutionSlug: 'sbi',
          productCategory: 'home_loan',
          sourceType: 'rate_card',
          sourceName: 'SBI EBLR',
          sourceUrl: 'https://sbi.bank.in/eblr',
        },
      ],
      { force: true, fetcher: changedFetch as unknown as typeof fetch },
    );

    expect(summary.succeeded).toBe(1);
    expect(summary.changesDetected).toBe(1);
    expect(insertedChecks[0]?.status).toBe('success');
    expect(insertedSnapshots[0]?.retrievalStatus).toBe('success');
    expect(insertedAnnouncements[0]?.verificationStatus).toBe('awaiting_verification');
  });

  it('skips duplicate monitoring run within 10 minutes', async () => {
    const { mockDb } = createMockDb(null, true);
    const fetchSpy = vi.fn();

    const summary = await runBankPageMonitor(
      mockDb,
      [
        {
          institutionSlug: 'sbi',
          productCategory: 'home_loan',
          sourceType: 'rate_card',
          sourceName: 'SBI EBLR',
          sourceUrl: 'https://sbi.bank.in/eblr',
        },
      ],
      { force: false, fetcher: fetchSpy as unknown as typeof fetch },
    );

    expect(summary.skippedDuplicateRun).toBe(true);
    expect(fetchSpy).not.toHaveBeenCalled();
  });
});
