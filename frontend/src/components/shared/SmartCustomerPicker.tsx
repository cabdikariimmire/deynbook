import { useMemo, useState } from 'react';
import { Check, Search, UserCheck, UserPlus, X } from 'lucide-react';
import { Input } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { formatMoney } from '@/utils/money';
import type { CustomerItem } from '@/types';

export interface SmartCustomerSelection {
  mode: 'existing' | 'new';
  customerId?: string;
  customer?: CustomerItem;
  newCustomer?: {
    fullName: string;
    phone: string;
    address: string;
  };
}

export function SmartCustomerPicker({
  customers,
  value,
  onChange,
  currency = 'USD',
  minorDigits = 2,
  disabled = false,
  showBalance = true,
}: {
  customers: CustomerItem[];
  value: SmartCustomerSelection | null;
  onChange: (next: SmartCustomerSelection | null) => void;
  currency?: string;
  minorDigits?: number;
  disabled?: boolean;
  showBalance?: boolean;
}) {
  const [query, setQuery] = useState('');
  const [open, setOpen] = useState(false);

  const trimmed = query.trim();

  const matches = useMemo(() => {
    if (!trimmed) return customers.slice(0, 8);
    const q = trimmed.toLowerCase();
    return customers
      .filter(
        (c) =>
          c.fullName.toLowerCase().includes(q) ||
          c.phone.toLowerCase().includes(q) ||
          c.customerCode.toLowerCase().includes(q)
      )
      .slice(0, 8);
  }, [customers, trimmed]);

  const exactMatch = useMemo(() => {
    if (!trimmed) return false;
    const q = trimmed.toLowerCase();
    return customers.some((c) => c.fullName.toLowerCase() === q || c.phone.toLowerCase() === q);
  }, [customers, trimmed]);

  if (value?.mode === 'existing' && value.customer) {
    return (
      <div className="space-y-1.5">
        <Label>Macmiilka *</Label>
        <div className="flex items-center justify-between gap-2 rounded-xl border border-primary/30 bg-primary/5 px-3 py-2.5">
          <div className="flex items-center gap-2.5 min-w-0">
            <div className="flex h-8 w-8 shrink-0 items-center justify-center rounded-lg bg-primary text-white">
              <UserCheck className="h-4 w-4" />
            </div>
            <div className="min-w-0">
              <p className="text-sm font-semibold text-foreground truncate">{value.customer.fullName}</p>
              <p className="text-[11px] text-muted-foreground truncate">
                {value.customer.phone}
                {showBalance
                  ? ` • Haraa: ${formatMoney(value.customer.outstandingBalanceMinor, currency, minorDigits)}`
                  : ''}
              </p>
            </div>
          </div>
          {!disabled && (
            <button
              type="button"
              onClick={() => {
                onChange(null);
                setQuery('');
              }}
              className="rounded-lg p-1 text-muted-foreground hover:bg-card hover:text-foreground"
              title="Beddel macmiilka"
            >
              <X className="h-4 w-4" />
            </button>
          )}
        </div>
      </div>
    );
  }

  if (value?.mode === 'new' && value.newCustomer) {
    return (
      <div className="rounded-xl border border-primary/30 bg-primary/5 p-3 space-y-2.5">
        <div className="flex items-center justify-between gap-2">
          <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-primary">
            <UserPlus className="h-3.5 w-3.5" />
            Macmiil Cusub (si toos ah ayuu u diiwaangashanayaa)
          </span>
          <button
            type="button"
            onClick={() => {
              onChange(null);
              setQuery('');
            }}
            className="text-xs text-muted-foreground hover:text-foreground inline-flex items-center gap-0.5"
          >
            <X className="h-3.5 w-3.5" /> Beddel
          </button>
        </div>
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
          <div className="space-y-1">
            <Label className="text-xs">Magaca Oo Buuxa *</Label>
            <Input
              value={value.newCustomer.fullName}
              onChange={(e) =>
                onChange({
                  mode: 'new',
                  newCustomer: { ...value.newCustomer!, fullName: e.target.value },
                })
              }
              placeholder="tusaale: Maxamed Faarax"
              className="bg-card h-9"
              required
            />
          </div>
          <div className="space-y-1">
            <Label className="text-xs">Taleefanka *</Label>
            <Input
              type="tel"
              value={value.newCustomer.phone}
              onChange={(e) =>
                onChange({
                  mode: 'new',
                  newCustomer: { ...value.newCustomer!, phone: e.target.value },
                })
              }
              placeholder="+252 61 500 1234"
              className="bg-card h-9 tabular-nums"
              required
            />
          </div>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-1.5 relative">
      <Label>Magaca ama Taleefanka Macmiilka *</Label>
      <div className="relative">
        <Search className="pointer-events-none absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
        <Input
          value={query}
          disabled={disabled}
          onFocus={() => setOpen(true)}
          onBlur={() => setTimeout(() => setOpen(false), 180)}
          onChange={(e) => {
            setQuery(e.target.value);
            setOpen(true);
          }}
          placeholder="Qor magaca qofka... haddii uu jiro waad dooranaysaa, haddii kale cusub"
          className="pl-9"
        />
      </div>

      {open && (trimmed.length > 0 || matches.length > 0) && (
        <div className="absolute left-0 right-0 top-full mt-1 z-50 max-h-60 overflow-y-auto rounded-xl border border-border bg-card shadow-lg divide-y divide-border">
          {matches.length > 0 && (
            <div className="py-1">
              <p className="px-3 py-1 text-[10px] font-bold uppercase tracking-wider text-muted-foreground">
                {trimmed ? 'Ma qofkaan baa?' : 'Macaamiisha ku jirta'}
              </p>
              {matches.map((c) => (
                <button
                  key={c.id}
                  type="button"
                  onMouseDown={(e) => {
                    e.preventDefault();
                    onChange({ mode: 'existing', customerId: c.id, customer: c });
                    setOpen(false);
                  }}
                  className="flex w-full items-center justify-between gap-2 px-3 py-2 text-left text-sm hover:bg-accent transition-colors"
                >
                  <div className="min-w-0">
                    <p className="font-semibold text-foreground truncate flex items-center gap-1.5">
                      <Check className="h-3.5 w-3.5 text-primary shrink-0 opacity-70" />
                      {c.fullName}
                    </p>
                    <p className="text-[11px] text-muted-foreground truncate">
                      {c.phone} • {c.customerCode}
                    </p>
                  </div>
                  {showBalance && (
                    <span className="shrink-0 text-xs font-semibold tabular-nums text-foreground">
                      {formatMoney(c.outstandingBalanceMinor, currency, minorDigits)}
                    </span>
                  )}
                </button>
              ))}
            </div>
          )}

          {trimmed.length >= 2 && !exactMatch && (
            <button
              type="button"
              onMouseDown={(e) => {
                e.preventDefault();
                const isPhone = /^[+\d\s-]{6,}$/.test(trimmed);
                onChange({
                  mode: 'new',
                  newCustomer: {
                    fullName: isPhone ? '' : trimmed,
                    phone: isPhone ? trimmed : '',
                    address: '',
                  },
                });
                setOpen(false);
              }}
              className="flex w-full items-center gap-2.5 bg-primary/5 px-3 py-2.5 text-left text-sm font-semibold text-primary hover:bg-primary/10 transition-colors"
            >
              <UserPlus className="h-4 w-4 shrink-0" />
              <span className="truncate">Ku dar macmiil cusub: &ldquo;{trimmed}&rdquo;</span>
            </button>
          )}
        </div>
      )}
    </div>
  );
}
