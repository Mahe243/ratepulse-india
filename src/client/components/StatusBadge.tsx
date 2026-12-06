import { AlertCircle, CheckCircle2, Clock, Newspaper, Users } from 'lucide-react';

interface StatusBadgeProps {
  status: string;
  isFixture?: boolean;
}

const STATUS_META: Record<
  string,
  { label: string; classes: string; Icon: typeof CheckCircle2 }
> = {
  officially_verified: {
    label: 'Officially Verified',
    classes: 'bg-emerald-50 text-emerald-800 border-emerald-200',
    Icon: CheckCircle2,
  },
  reported_by_media: {
    label: 'Reported by Media',
    classes: 'bg-amber-50 text-amber-900 border-amber-200',
    Icon: Newspaper,
  },
  borrower_reported: {
    label: 'Borrower Reported',
    classes: 'bg-blue-50 text-blue-800 border-blue-200',
    Icon: Users,
  },
  awaiting_verification: {
    label: 'Awaiting Verification',
    classes: 'bg-slate-100 text-slate-700 border-slate-300',
    Icon: Clock,
  },
  rejected: {
    label: 'Rejected',
    classes: 'bg-rose-50 text-rose-800 border-rose-200',
    Icon: AlertCircle,
  },
};

export function StatusBadge({ status, isFixture }: StatusBadgeProps) {
  const meta = STATUS_META[status] ?? STATUS_META.awaiting_verification!;
  const { Icon } = meta;

  return (
    <span className="inline-flex flex-wrap items-center gap-1.5">
      <span
        className={`inline-flex items-center gap-1 rounded-full border px-2.5 py-0.5 text-xs font-medium ${meta.classes}`}
      >
        <Icon className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
        {meta.label}
      </span>
      {isFixture && (
        <span className="inline-flex items-center rounded-full border border-purple-200 bg-purple-50 px-2 py-0.5 text-[11px] font-medium text-purple-800">
          Dev Fixture
        </span>
      )}
    </span>
  );
}
