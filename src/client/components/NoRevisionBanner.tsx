import { Info } from 'lucide-react';
import { formatTimestamp } from '../lib/api';

interface NoRevisionBannerProps {
  lastCheckedAt: string | null;
  contextLabel?: string;
}

export function NoRevisionBanner({ lastCheckedAt, contextLabel }: NoRevisionBannerProps) {
  return (
    <div
      role="status"
      className="flex items-start gap-3 rounded-lg border border-slate-200 bg-white p-4 text-sm text-slate-700"
    >
      <Info className="mt-0.5 h-4 w-4 shrink-0 text-slate-500" aria-hidden="true" />
      <div>
        <p className="font-medium text-slate-900">
          No verified rate revision found in the sources monitored as of{' '}
          <span className="tabular-nums font-semibold">{formatTimestamp(lastCheckedAt)}</span>.
        </p>
        {contextLabel && <p className="mt-1 text-slate-600">{contextLabel}</p>}
      </div>
    </div>
  );
}
