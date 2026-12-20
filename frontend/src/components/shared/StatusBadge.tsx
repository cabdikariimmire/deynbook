import { useTranslation } from 'react-i18next';
import { Badge } from '@/components/ui/badge';

export function StatusBadge({ status }: { status: string }) {
  const { t } = useTranslation();
  const s = status.toUpperCase();

  let variant: 'success' | 'warning' | 'danger' | 'info' | 'neutral' | 'default' = 'neutral';
  if (s === 'PAID' || s === 'ACTIVE' || s === 'COMPLETED') variant = 'success';
  else if (s === 'PARTIAL' || s === 'UPCOMING') variant = 'warning';
  else if (s === 'UNPAID' || s === 'OVERDUE' || s === 'REVERSED') variant = 'danger';
  else if (s === 'REVIEWED_AND_OPENED') variant = 'info';

  return <Badge variant={variant}>{t(`status.${s}`, s.replace(/_/g, ' '))}</Badge>;
}

export function EmptyState({
  icon: Icon,
  title,
  description,
  action,
}: {
  icon: React.ComponentType<{ className?: string }>;
  title: string;
  description: string;
  action?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col items-center justify-center rounded-2xl border border-dashed border-border bg-card/50 px-6 py-12 text-center">
      <div className="flex h-12 w-12 items-center justify-center rounded-xl bg-secondary text-muted-foreground mb-3">
        <Icon className="h-6 w-6" aria-hidden="true" />
      </div>
      <h3 className="font-heading text-base font-semibold text-foreground">{title}</h3>
      <p className="mt-1 max-w-sm text-sm text-muted-foreground">{description}</p>
      {action && <div className="mt-4">{action}</div>}
    </div>
  );
}

export function PaginationBar({
  page,
  totalPages,
  total,
  onPageChange,
}: {
  page: number;
  totalPages: number;
  total: number;
  onPageChange: (next: number) => void;
}) {
  if (totalPages <= 1) return null;
  return (
    <div className="flex items-center justify-between border-t border-border px-4 py-3 text-sm">
      <span className="text-muted-foreground tabular-nums">
        Page {page} of {totalPages} ({total} total)
      </span>
      <div className="flex items-center gap-2">
        <button
          type="button"
          disabled={page <= 1}
          onClick={() => onPageChange(page - 1)}
          className="rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-accent disabled:opacity-40"
        >
          Previous
        </button>
        <button
          type="button"
          disabled={page >= totalPages}
          onClick={() => onPageChange(page + 1)}
          className="rounded-lg border border-border bg-card px-3 py-1.5 text-xs font-medium text-foreground hover:bg-accent disabled:opacity-40"
        >
          Next
        </button>
      </div>
    </div>
  );
}
