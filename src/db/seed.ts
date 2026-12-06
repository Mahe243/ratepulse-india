import 'dotenv/config';
import { eq } from 'drizzle-orm';
import { createDb } from './index';
import {
  announcementSources,
  announcements,
  depositRates,
  institutionAliases,
  institutions,
  lendingBenchmarks,
  lendingRates,
  rateHistory,
  rbiPolicyEvents,
  sourceChecks,
} from './schema';

const CANONICAL_INSTITUTIONS = [
  {
    slug: 'rbi',
    name: 'Reserve Bank of India',
    shortName: 'RBI',
    category: 'central_bank',
    officialWebsite: 'https://www.rbi.org.in',
    ratesPageUrl: 'https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx',
    aliases: ['RBI', 'Reserve Bank of India', 'Reserve Bank', 'MPC'],
  },
  {
    slug: 'sbi',
    name: 'State Bank of India',
    shortName: 'SBI',
    category: 'public_sector_bank',
    officialWebsite: 'https://sbi.co.in',
    ratesPageUrl: 'https://sbi.co.in/web/interest-rates/interest-rates/loan-schemes-interest-rates',
    aliases: ['SBI', 'State Bank of India', 'State Bank'],
  },
  {
    slug: 'hdfc-bank',
    name: 'HDFC Bank',
    shortName: 'HDFC',
    category: 'private_sector_bank',
    officialWebsite: 'https://www.hdfcbank.com',
    ratesPageUrl: 'https://www.hdfcbank.com/personal/resources/rates',
    aliases: ['HDFC Bank', 'HDFC', 'HDFC Bank Ltd'],
  },
  {
    slug: 'icici-bank',
    name: 'ICICI Bank',
    shortName: 'ICICI',
    category: 'private_sector_bank',
    officialWebsite: 'https://www.icicibank.com',
    ratesPageUrl: 'https://www.icicibank.com/personal-banking/loans/home-loan/interest-rates',
    aliases: ['ICICI Bank', 'ICICI', 'ICICI Bank Ltd'],
  },
  {
    slug: 'axis-bank',
    name: 'Axis Bank',
    shortName: 'Axis',
    category: 'private_sector_bank',
    officialWebsite: 'https://www.axisbank.com',
    ratesPageUrl: 'https://www.axisbank.com/interest-rate-on-deposits',
    aliases: ['Axis Bank', 'Axis', 'Axis Bank Ltd'],
  },
  {
    slug: 'kotak-mahindra-bank',
    name: 'Kotak Mahindra Bank',
    shortName: 'Kotak',
    category: 'private_sector_bank',
    officialWebsite: 'https://www.kotak.com',
    ratesPageUrl: 'https://www.kotak.com/en/personal-banking/loans/home-loan/interest-rate.html',
    aliases: ['Kotak Mahindra Bank', 'Kotak Bank', 'Kotak'],
  },
  {
    slug: 'bank-of-baroda',
    name: 'Bank of Baroda',
    shortName: 'BoB',
    category: 'public_sector_bank',
    officialWebsite: 'https://www.bankofbaroda.in',
    ratesPageUrl: 'https://www.bankofbaroda.in/interest-rate-and-service-charges/loans-and-advances-interest-rates',
    aliases: ['Bank of Baroda', 'BoB', 'Baroda'],
  },
  {
    slug: 'punjab-national-bank',
    name: 'Punjab National Bank',
    shortName: 'PNB',
    category: 'public_sector_bank',
    officialWebsite: 'https://www.pnbindia.in',
    ratesPageUrl: 'https://www.pnbindia.in/interest-rates-on-advances.html',
    aliases: ['Punjab National Bank', 'PNB'],
  },
  {
    slug: 'canara-bank',
    name: 'Canara Bank',
    shortName: 'Canara',
    category: 'public_sector_bank',
    officialWebsite: 'https://canarabank.com',
    ratesPageUrl: 'https://canarabank.com/pages/interest-rates',
    aliases: ['Canara Bank', 'Canara'],
  },
] as const;

async function main() {
  const databaseUrl = process.env.DATABASE_URL;
  if (!databaseUrl) {
    console.error('DATABASE_URL is not set. Aborting seed.');
    process.exit(1);
  }

  const withDevFixtures = process.argv.includes('--with-dev-fixtures');
  const db = createDb(databaseUrl);

  console.log('Seeding canonical institutions and aliases...');
  const instMap = new Map<string, string>();

  for (const inst of CANONICAL_INSTITUTIONS) {
    const existing = await db
      .select()
      .from(institutions)
      .where(eq(institutions.slug, inst.slug))
      .limit(1);

    let instId: string;
    if (existing[0]) {
      instId = existing[0].id;
    } else {
      const [inserted] = await db
        .insert(institutions)
        .values({
          slug: inst.slug,
          name: inst.name,
          shortName: inst.shortName,
          category: inst.category,
          officialWebsite: inst.officialWebsite,
          ratesPageUrl: inst.ratesPageUrl,
          isActive: true,
        })
        .returning({ id: institutions.id });
      instId = inserted!.id;
    }
    instMap.set(inst.slug, instId);

    for (const alias of inst.aliases) {
      await db
        .insert(institutionAliases)
        .values({ institutionId: instId, alias })
        .onConflictDoNothing();
    }
  }

  if (withDevFixtures) {
    console.log('Inserting clearly labelled development test fixtures (--with-dev-fixtures)...');
    const rbiId = instMap.get('rbi')!;
    const sbiId = instMap.get('sbi')!;
    const hdfcId = instMap.get('hdfc-bank')!;

    const existingRbi = await db.select().from(rbiPolicyEvents).limit(1);
    if (existingRbi.length === 0) {
      await db.insert(rbiPolicyEvents).values([
        {
          repoRate: '6.500',
          sdfRate: '6.250',
          msfRate: '6.750',
          bankRate: '6.750',
          mpcStance: 'Neutral (Dev Fixture)',
          repoDeltaBps: 0,
          announcementDate: '2024-10-09',
          effectiveDate: '2024-10-09',
          title: '[DEV FIXTURE] RBI MPC Statement — Policy Repo Rate Unchanged at 6.50%',
          summary:
            'Development test fixture representing an RBI Monetary Policy Committee decision. Replace with live RBI RSS ingestion in production.',
          sourceUrl: 'https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx',
          verificationStatus: 'officially_verified',
          isReferenceFixture: true,
        },
      ]);
    }

    const existingBenchmarks = await db.select().from(lendingBenchmarks).limit(1);
    if (existingBenchmarks.length === 0) {
      const [sbiEblr] = await db
        .insert(lendingBenchmarks)
        .values({
          institutionId: sbiId,
          benchmarkType: 'EBLR',
          benchmarkName: 'SBI External Benchmark Lending Rate (EBLR)',
          currentRate: '9.150',
          previousRate: '9.150',
          announcementDate: '2024-10-15',
          effectiveDate: '2024-10-15',
          resetFrequency: 'Quarterly',
          verificationStatus: 'officially_verified',
          sourceUrl: 'https://sbi.co.in/web/interest-rates/interest-rates/loan-schemes-interest-rates',
          isReferenceFixture: true,
        })
        .returning({ id: lendingBenchmarks.id });

      await db.insert(lendingRates).values([
        {
          institutionId: sbiId,
          benchmarkId: sbiEblr!.id,
          loanCategory: 'home_loan',
          benchmarkType: 'EBLR',
          benchmarkRate: '9.150',
          spreadMin: '-0.650',
          spreadMax: '0.500',
          effectiveRateMin: '8.500',
          effectiveRateMax: '9.650',
          announcementDate: '2024-10-15',
          effectiveDate: '2024-10-15',
          verificationStatus: 'officially_verified',
          sourceUrl: 'https://sbi.co.in/web/interest-rates/interest-rates/loan-schemes-interest-rates',
          notes: 'Development fixture: effective rate depends on CIBIL score and loan-to-value.',
          isReferenceFixture: true,
        },
        {
          institutionId: hdfcId,
          loanCategory: 'home_loan',
          benchmarkType: 'EBLR',
          benchmarkRate: '6.500',
          spreadMin: '2.250',
          spreadMax: '2.900',
          effectiveRateMin: '8.750',
          effectiveRateMax: '9.400',
          announcementDate: '2024-10-15',
          effectiveDate: '2024-10-15',
          verificationStatus: 'reported_by_media',
          sourceUrl: 'https://www.hdfcbank.com/personal/resources/rates',
          notes: 'Development fixture: repo-linked spread varies by borrower credit profile.',
          isReferenceFixture: true,
        },
      ]);

      await db.insert(depositRates).values([
        {
          institutionId: sbiId,
          depositCategory: 'fixed_deposit',
          tenureLabel: '1 year to less than 2 years',
          tenureMinDays: 365,
          tenureMaxDays: 729,
          generalRate: '6.800',
          seniorRate: '7.300',
          isCallable: true,
          payoutType: 'cumulative',
          minDepositInr: '1000.00',
          announcementDate: '2024-06-15',
          effectiveDate: '2024-06-15',
          verificationStatus: 'officially_verified',
          sourceUrl: 'https://sbi.co.in/web/interest-rates/interest-rates/deposit-rates',
          notes: 'Development fixture for domestic retail term deposits below ₹3 crore.',
          isReferenceFixture: true,
        },
        {
          institutionId: sbiId,
          depositCategory: 'savings_account',
          tenureLabel: 'Balance up to ₹10 Crore',
          tenureMinDays: 1,
          tenureMaxDays: 36500,
          generalRate: '2.700',
          seniorRate: '2.700',
          isCallable: true,
          payoutType: 'quarterly',
          minDepositInr: '0.00',
          announcementDate: '2024-06-15',
          effectiveDate: '2024-06-15',
          verificationStatus: 'officially_verified',
          sourceUrl: 'https://sbi.co.in/web/interest-rates/interest-rates/deposit-rates',
          notes: 'Development fixture: calculated on daily product basis, paid quarterly.',
          isReferenceFixture: true,
        },
      ]);

      const [ann] = await db
        .insert(announcements)
        .values({
          institutionId: rbiId,
          slug: 'dev-fixture-rbi-mpc-repo-hold',
          title: '[DEV FIXTURE] RBI MPC Keeps Policy Repo Rate Unchanged at 6.50%',
          category: 'rbi_policy',
          productCategory: 'policy_rate',
          benchmarkType: 'EBLR',
          previousRate: '6.500',
          revisedRate: '6.500',
          deltaBps: 0,
          announcementDate: '2024-10-09',
          publicationDate: '2024-10-09',
          effectiveDate: '2024-10-09',
          customerCategory: 'All Borrowers & Depositors',
          verificationStatus: 'officially_verified',
          summary:
            'Development fixture: MPC voted to keep the policy repo rate unchanged at 6.50% and shifted stance to Neutral.',
          customerImplication:
            'External benchmark (EBLR/RLLR) linked loans should not see an immediate repo-driven change, though individual bank spreads and MCLR resets still apply.',
          canonicalUrl: 'https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx',
          contentHash: 'dev-fixture-rbi-mpc-repo-hold-hash',
          isReferenceFixture: true,
        })
        .onConflictDoNothing()
        .returning({ id: announcements.id });

      if (ann) {
        await db.insert(announcementSources).values({
          announcementId: ann.id,
          sourceUrl: 'https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx',
          publisher: 'Reserve Bank of India',
          sourceType: 'official_rbi',
        });

        await db.insert(rateHistory).values({
          institutionId: rbiId,
          announcementId: ann.id,
          rateKind: 'benchmark',
          label: 'RBI Policy Repo Rate',
          previousRate: '6.500',
          revisedRate: '6.500',
          deltaBps: 0,
          effectiveDate: '2024-10-09',
          verificationStatus: 'officially_verified',
          sourceUrl: 'https://www.rbi.org.in/Scripts/BS_PressReleaseDisplay.aspx',
        });
      }

      await db.insert(sourceChecks).values({
        sourceName: 'RBI Press Releases RSS (Dev Fixture)',
        sourceUrl: 'https://www.rbi.org.in/pressreleases_rss.xml',
        sourceType: 'official_rbi',
        status: 'success',
        itemsFound: 1,
        itemsIngested: 1,
      });
    }
  }

  console.log('Seed completed successfully.');
}

main().catch((err) => {
  console.error('Seed failed:', err);
  process.exit(1);
});
