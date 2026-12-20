import { Link, useLocation } from 'react-router-dom';
import { cn } from '@/lib/utils';

export function PageHeader({
  title,
  subtitle,
  actions,
}: {
  title: string;
  subtitle?: string;
  actions?: React.ReactNode;
}) {
  return (
    <div className="flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
      <div className="min-w-0">
        <h2 className="font-heading text-xl sm:text-2xl font-bold tracking-tight text-foreground truncate">
          {title}
        </h2>
        {subtitle && <p className="text-xs sm:text-sm text-muted-foreground mt-0.5">{subtitle}</p>}
      </div>
      {actions && <div className="flex flex-wrap items-center gap-2 shrink-0">{actions}</div>}
    </div>
  );
}

export function SubNavTabs({
  items,
}: {
  items: Array<{ to: string; label: string }>;
}) {
  const location = useLocation();
  return (
    <div className="inline-flex items-center gap-1 rounded-xl border border-border bg-secondary/50 p-1 overflow-x-auto max-w-full">
      {items.map((item) => {
        const active = location.pathname === item.to;
        return (
          <Link
            key={item.to}
            to={item.to}
            className={cn(
              'rounded-lg px-3.5 py-1.5 text-xs font-semibold whitespace-nowrap transition-all',
              active
                ? 'bg-card text-foreground shadow-sm'
                : 'text-muted-foreground hover:text-foreground'
            )}
          >
            {item.label}
          </Link>
        );
      })}
    </div>
  );
}
