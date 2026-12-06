import {
  AlertTriangle,
  CheckCircle2,
  Clock,
  Database,
  ExternalLink,
  History,
  TrendingUp,
} from 'lucide-react';
import type { DataStatusCode, DataStatusSummary } from '../../domain/types';
import { formatDisplayDate, formatTimestamp } from '../lib/api';

const STATUS_CONFIG: Record<
  DataStatusCode,
  { label: string; border: string; bg: string; text: string; Icon: typeof Database }
> = {
  NO_DATA_YET: {
    label: 'Not Tracked Yet',
    border: 'border-slate-200',
    bg: 'bg-white',
    text: 'text-slate-700',
    Icon: Database,
  },
  CHECK_FAILED: {
    label: 'Source Check Failed',
    border: 'border-rose-200',
    bg: 'bg-rose-50/70',
    text: 'text-rose-900',
    Icon: AlertTriangle,
  },
  NOT_CHECKED_SINCE_EVENT: {
    label: 'Not Checked Since RBI Event',
    border: 'border-amber-200',
    bg: 'bg-amber-50/70',
    text: 'text-amber-900',
    Icon: Clock,
  },
  EXPIRED: {
    label: 'Expired Rate Card',
    border: 'border-rose-200',
    bg: 'bg-rose-50/70',
    text: 'text-rose-900',
    Icon: History,
  },
  SOURCE_STALE: {
    label: 'Source Stale',
    border: 'border-amber-200',
    bg: 'bg-amber-50/70',
    text: 'text-amber-900',
    Icon: AlertTriangle,
  },
  RATE_CHANGED: {
    label: 'Rate Revised',
    border: 'border-blue-200',
    bg: 'bg-blue-50/60',
    text: 'text-blue-900',
    Icon: TrendingUp,
  },
  CHECKED_UNCHANGED: {
    label: 'Checked (Unchanged)',
    border: 'border-emerald-200',
    bg: 'bg-emerald-50/60',
    text: 'text-emerald-900',
    Icon: CheckCircle2,
  },
};

export function DataStatusBanner({ statusSummary }: { statusSummary: DataStatusSummary | null | undefined }) {
  if (!statusSummary) return null;
  const cfg = STATUS_CONFIG[statusSummary.status] ?? STATUS_CONFIG.NO_DATA_YET;
  const { Icon } = cfg;

  return (
    <div
      role="status"
      className={`flex items-start gap-3 rounded-lg border p-4 text-sm ${cfg.border} ${cfg.bg} ${cfg.text}`}
    >
      <Icon className="mt-0.5 h-4 w-4 shrink-0" aria-hidden="true" />
      <div className="min-w-0 flex-1 space-y-1">
        <div className="flex flex-wrap items-center gap-2">
          <span className="rounded bg-white/80 px-2 py-0.5 text-xs font-semibold uppercase tracking-wide ring-1 ring-inset ring-black/10">
            {cfg.label}
          </span>
          {statusSummary.rbiEventDate && (
            <span className="text-xs opacity-80">
              Latest RBI event: {formatDisplayDate(statusSummary.rbiEventDate)}
            </span>
          )}
        </div>
        <p className="font-medium">{statusSummary.message}</p>
        <div className="flex flex-wrap gap-x-4 gap-y-1 text-xs opacity-85">
          <span className="tabular-nums">
            Last attempted: {formatTimestamp(statusSummary.lastAttemptedAt)}
          </span>
          <span className="tabular-nums">
            Last successful: {formatTimestamp(statusSummary.lastSuccessfulAt)}
          </span>
          {statusSummary.sourceUrl && (
            <a
              href={statusSummary.sourceUrl}
              target="_blank"
              rel="noreferrer"
              className="inline-flex items-center gap-1 font-medium underline"
            >
              Monitored source <ExternalLink className="h-3 w-3" aria-hidden="true" />
            </a>
          )}
        </div>
      </div>
    </div>
  );
}
