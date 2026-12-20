import { cn } from '@/lib/utils';

interface LogoProps {
  collapsed?: boolean;
  darkText?: boolean;
  className?: string;
}

export function DeynBookLogo({ collapsed = false, darkText = false, className }: LogoProps) {
  return (
    <div className={cn('inline-flex items-center gap-2.5 select-none', className)}>
      <svg
        width="34"
        height="34"
        viewBox="0 0 64 64"
        fill="none"
        xmlns="http://www.w3.org/2000/svg"
        aria-hidden="true"
        className="shrink-0"
      >
        <rect width="64" height="64" rx="16" fill="#059669" />
        <rect x="14" y="13" width="36" height="38" rx="6" stroke="#FFFFFF" strokeWidth="3.2" />
        <line x1="23" y1="14" x2="23" y2="50" stroke="#FFFFFF" strokeWidth="2.6" strokeOpacity="0.85" />
        <path
          d="M29 33.5L35 39.5L45.5 25.5"
          stroke="#FFFFFF"
          strokeWidth="3.6"
          strokeLinecap="round"
          strokeLinejoin="round"
        />
      </svg>
      {!collapsed && (
        <div className="flex flex-col leading-none">
          <span
            className={cn(
              'font-heading text-lg font-bold tracking-tight',
              darkText ? 'text-foreground' : 'text-white'
            )}
          >
            Deyn<span className="text-emerald-400">Book</span>
          </span>
          <span
            className={cn(
              'text-[10px] font-medium tracking-wider uppercase mt-0.5',
              darkText ? 'text-muted-foreground' : 'text-slate-400'
            )}
          >
            Debt Ledger
          </span>
        </div>
      )}
    </div>
  );
}
