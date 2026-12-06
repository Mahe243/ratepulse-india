import { z } from 'zod';
import {
  BENCHMARK_TYPES,
  COMPOUNDING_FREQUENCIES,
  DEPOSIT_CATEGORIES,
  LOAN_CATEGORIES,
  PAYOUT_TYPES,
  REPORT_TYPES,
  VERIFICATION_STATUSES,
} from '../types';

const PAN_REGEX = /\b[A-Z]{5}[0-9]{4}[A-Z]\b/i;
const AADHAAR_REGEX = /\b\d{4}[\s-]?\d{4}[\s-]?\d{4}\b/;
const LONG_DIGITS_REGEX = /\b\d{11,18}\b/;

export function containsSensitivePII(text: string): boolean {
  return PAN_REGEX.test(text) || AADHAAR_REGEX.test(text) || LONG_DIGITS_REGEX.test(text);
}

export const borrowerReportInputSchema = z.object({
  institutionId: z.string().uuid('Please select a valid bank or institution.'),
  reportType: z.enum(REPORT_TYPES),
  productCategory: z.string().min(2).max(64),
  benchmarkType: z.enum(BENCHMARK_TYPES).optional().nullable(),
  previousRate: z.coerce.number().min(0.01, 'Rate must be above 0%').max(45, 'Rate must be <= 45%'),
  revisedRate: z.coerce.number().min(0.01, 'Rate must be above 0%').max(45, 'Rate must be <= 45%'),
  effectiveDate: z.string().regex(/^\d{4}-\d{2}-\d{2}$/, 'Use YYYY-MM-DD format.'),
  supportingUrl: z
    .string()
    .trim()
    .url('Enter a valid https:// URL')
    .refine((u) => u.startsWith('https://'), 'Only https:// source URLs are accepted.')
    .optional()
    .or(z.literal('')),
  notes: z
    .string()
    .trim()
    .max(500, 'Notes must be 500 characters or fewer.')
    .refine((val) => !containsSensitivePII(val), {
      message: 'Do not include account numbers, PAN, Aadhaar, or personal identifiers.',
    })
    .optional()
    .or(z.literal('')),
});

export type BorrowerReportInput = z.infer<typeof borrowerReportInputSchema>;

export const lendingRatesQuerySchema = z.object({
  institutionSlug: z.string().optional(),
  loanCategory: z.enum(LOAN_CATEGORIES).optional(),
  benchmarkType: z.enum(BENCHMARK_TYPES).optional(),
  verificationStatus: z.enum(VERIFICATION_STATUSES).optional(),
});

export const depositRatesQuerySchema = z.object({
  institutionSlug: z.string().optional(),
  depositCategory: z.enum(DEPOSIT_CATEGORIES).optional(),
  payoutType: z.enum(PAYOUT_TYPES).optional(),
  seniorOnly: z.coerce.boolean().optional(),
});

export const announcementsQuerySchema = z.object({
  institutionSlug: z.string().optional(),
  verificationStatus: z.enum(VERIFICATION_STATUSES).optional(),
  category: z.string().optional(),
  limit: z.coerce.number().int().min(1).max(100).default(30),
});

export const loanCalculatorInputSchema = z.object({
  principal: z
    .number({ message: 'Enter a valid loan principal.' })
    .positive('Outstanding principal must be greater than ₹0.')
    .max(1_000_000_000, 'Principal must be ₹100 Crore or less.'),
  annualRatePercent: z
    .number({ message: 'Enter a valid interest rate.' })
    .min(0, 'Interest rate cannot be negative.')
    .max(36, 'Interest rate must be 36% or less.'),
  remainingTenureMonths: z
    .number({ message: 'Enter a valid tenure in months.' })
    .int('Remaining tenure must be a whole number of months.')
    .min(1, 'Remaining tenure must be at least 1 month.')
    .max(480, 'Remaining tenure cannot exceed 480 months (40 years).'),
  currentEmiOverride: z
    .number({ message: 'Enter a valid EMI amount.' })
    .positive('Current EMI must be greater than ₹0.')
    .optional(),
});

export const fdCalculatorInputSchema = z.object({
  principal: z
    .number({ message: 'Enter a valid deposit principal.' })
    .positive('Deposit principal must be greater than ₹0.')
    .max(1_000_000_000, 'Principal must be ₹100 Crore or less.'),
  annualRatePercent: z
    .number({ message: 'Enter a valid FD interest rate.' })
    .min(0.01, 'Interest rate must be at least 0.01%.')
    .max(20, 'FD interest rate must be 20% or less.'),
  tenureDays: z
    .number({ message: 'Enter a valid tenure in days.' })
    .int('Tenure must be a whole number of days.')
    .min(7, 'Minimum FD tenure is 7 days.')
    .max(3650, 'Maximum FD tenure is 3,650 days (10 years).'),
  compoundingFrequency: z.enum(COMPOUNDING_FREQUENCIES),
  payoutType: z.enum(PAYOUT_TYPES),
});

export const savingsCalculatorInputSchema = z.object({
  averageDailyBalance: z
    .number({ message: 'Enter a valid balance.' })
    .min(0, 'Balance cannot be negative.')
    .max(1_000_000_000, 'Balance must be ₹100 Crore or less.'),
  days: z
    .number({ message: 'Enter a valid number of days.' })
    .int('Days must be a whole number.')
    .min(1, 'Period must be at least 1 day.')
    .max(365, 'Period cannot exceed 365 days.'),
  slab1Rate: z.number().min(0, 'Rate cannot be negative.').max(20, 'Rate must be 20% or less.'),
  slab2Rate: z.number().min(0, 'Rate cannot be negative.').max(20, 'Rate must be 20% or less.'),
});

export const adminModerationSchema = z.object({
  action: z.enum(['verify', 'reject', 'mark_media']),
  reason: z.string().trim().min(3).max(300),
});
