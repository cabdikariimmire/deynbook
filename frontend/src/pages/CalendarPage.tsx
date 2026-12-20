import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  addMonths,
  eachDayOfInterval,
  endOfMonth,
  endOfWeek,
  format,
  isSameDay,
  isSameMonth,
  startOfMonth,
  startOfWeek,
  subMonths,
} from 'date-fns';
import {
  AlertTriangle,
  Calendar as CalendarIcon,
  ChevronLeft,
  ChevronRight,
  CreditCard,
  MessageSquare,
  Plus,
} from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card, CardContent, CardHeader, CardTitle } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { StatusBadge } from '@/components/shared/StatusBadge';
import { PageHeader } from '@/components/shared/PageHeader';
import { DebtFormDialog } from '@/components/forms/DebtFormDialog';
import { PaymentFormDialog } from '@/components/forms/PaymentFormDialog';
import { ReceiptDialog } from '@/components/forms/ReceiptDialog';
import { WhatsAppReminderDialog } from '@/components/forms/WhatsAppReminderDialog';
import { useGetDebtsQuery, useGetMeQuery, useGetPaymentsQuery } from '@/services/api';
import { formatMoney } from '@/utils/money';
import { cn } from '@/lib/utils';

const WEEKDAYS = ['Sun', 'Mon', 'Tue', 'Wed', 'Thu', 'Fri', 'Sat'];

export function CalendarPage() {
  const { t } = useTranslation();
  const { data: meRes } = useGetMeQuery();
  const currency = meRes?.data.business?.currency ?? 'USD';
  const minorDigits = meRes?.data.business?.minorUnitDigits ?? 2;

  const [currentMonth, setCurrentMonth] = useState(() => startOfMonth(new Date()));
  const [selectedDate, setSelectedDate] = useState(() => new Date());

  const [debtOpen, setDebtOpen] = useState(false);
  const [payTarget, setPayTarget] = useState<{ customerId: string; debtId?: string } | null>(null);
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [waTarget, setWaTarget] = useState<any>(null);

  const monthStart = startOfMonth(currentMonth);
  const monthEnd = endOfMonth(currentMonth);
  const gridStart = startOfWeek(monthStart);
  const gridEnd = endOfWeek(monthEnd);
  const days = useMemo(() => eachDayOfInterval({ start: gridStart, end: gridEnd }), [gridStart, gridEnd]);

  const { data: debtsRes, isLoading: loadingDebts } = useGetDebtsQuery({ limit: 100 });
  const { data: paymentsRes, isLoading: loadingPayments } = useGetPaymentsQuery({
    limit: 100,
    from: format(gridStart, 'yyyy-MM-dd'),
    to: format(gridEnd, 'yyyy-MM-dd'),
  });

  const debts = debtsRes?.data ?? [];
  const payments = paymentsRes?.data ?? [];

  // Index debts by dueDateLocal and payments by local YYYY-MM-DD
  const eventsByDate = useMemo(() => {
    const map = new Map<
      string,
      {
        debtsDue: typeof debts;
        paymentsReceived: typeof payments;
        overdueCount: number;
      }
    >();

    const ensure = (key: string) => {
      let entry = map.get(key);
      if (!entry) {
        entry = { debtsDue: [], paymentsReceived: [], overdueCount: 0 };
        map.set(key, entry);
      }
      return entry;
    };

    for (const d of debts) {
      if (!d.dueDateLocal || d.isReversed) continue;
      const entry = ensure(d.dueDateLocal);
      entry.debtsDue.push(d);
      if (d.isOverdue) entry.overdueCount += 1;
    }

    for (const p of payments) {
      if (p.isReversed) continue;
      const key = format(new Date(p.paidAt), 'yyyy-MM-dd');
      ensure(key).paymentsReceived.push(p);
    }

    return map;
  }, [debts, payments]);

  // Month summary totals
  const monthPrefix = format(currentMonth, 'yyyy-MM');
  const monthStats = useMemo(() => {
    let dueMinor = 0;
    let overdueMinor = 0;
    let collectedMinor = 0;
    for (const d of debts) {
      if (!d.isReversed && d.dueDateLocal?.startsWith(monthPrefix) && d.remainingAmountMinor > 0) {
        dueMinor += d.remainingAmountMinor;
        if (d.isOverdue) overdueMinor += d.remainingAmountMinor;
      }
    }
    for (const p of payments) {
      if (!p.isReversed && format(new Date(p.paidAt), 'yyyy-MM') === monthPrefix) {
        collectedMinor += p.amountMinor;
      }
    }
    return { dueMinor, overdueMinor, collectedMinor };
  }, [debts, payments, monthPrefix]);

  const selectedKey = format(selectedDate, 'yyyy-MM-dd');
  const selectedEvents = eventsByDate.get(selectedKey) ?? {
    debtsDue: [],
    paymentsReceived: [],
    overdueCount: 0,
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('nav.calendar')}
        subtitle="Track debt due dates, overdue deadlines, and daily payment collections."
        actions={
          <>
            <Button variant="outline" size="sm" onClick={() => setDebtOpen(true)}>
              <Plus className="h-4 w-4" />
              {t('actions.addDebt')}
            </Button>
            <Button size="sm" onClick={() => setPayTarget({ customerId: '' })}>
              <CreditCard className="h-4 w-4" />
              {t('actions.recordPayment')}
            </Button>
          </>
        }
      />

      {/* Month Summary Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card className="p-4 border-t-[3px] border-t-amber-500">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Due in {format(currentMonth, 'MMMM')}
          </p>
          <p className="mt-1 font-heading text-xl font-bold tabular-nums text-foreground">
            {formatMoney(monthStats.dueMinor, currency, minorDigits)}
          </p>
        </Card>
        <Card className="p-4 border-t-[3px] border-t-red-500">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Overdue in {format(currentMonth, 'MMMM')}
          </p>
          <p className="mt-1 font-heading text-xl font-bold tabular-nums text-destructive">
            {formatMoney(monthStats.overdueMinor, currency, minorDigits)}
          </p>
        </Card>
        <Card className="p-4 border-t-[3px] border-t-primary">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            Collected in {format(currentMonth, 'MMMM')}
          </p>
          <p className="mt-1 font-heading text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {formatMoney(monthStats.collectedMinor, currency, minorDigits)}
          </p>
        </Card>
      </div>

      {/* Calendar Grid + Selected Day Agenda */}
      <div className="grid grid-cols-1 xl:grid-cols-12 gap-5">
        <Card className="xl:col-span-8 overflow-hidden">
          <div className="flex items-center justify-between border-b border-border px-4 py-3.5">
            <h3 className="font-heading text-base font-bold text-foreground flex items-center gap-2">
              <CalendarIcon className="h-4 w-4 text-primary" />
              {format(currentMonth, 'MMMM yyyy')}
            </h3>
            <div className="flex items-center gap-1.5">
              <Button
                variant="outline"
                size="sm"
                onClick={() => {
                  const today = new Date();
                  setCurrentMonth(startOfMonth(today));
                  setSelectedDate(today);
                }}
              >
                Today
              </Button>
              <Button
                variant="outline"
                size="icon"
                aria-label="Previous month"
                onClick={() => setCurrentMonth((m) => subMonths(m, 1))}
              >
                <ChevronLeft className="h-4 w-4" />
              </Button>
              <Button
                variant="outline"
                size="icon"
                aria-label="Next month"
                onClick={() => setCurrentMonth((m) => addMonths(m, 1))}
              >
                <ChevronRight className="h-4 w-4" />
              </Button>
            </div>
          </div>

          {loadingDebts || loadingPayments ? (
            <div className="p-5">
              <Skeleton className="h-80 rounded-xl" />
            </div>
          ) : (
            <div className="p-3 sm:p-4">
              <div className="grid grid-cols-7 mb-2 text-center text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                {WEEKDAYS.map((wd) => (
                  <div key={wd} className="py-1">
                    {wd}
                  </div>
                ))}
              </div>

              <div className="grid grid-cols-7 gap-1 sm:gap-1.5">
                {days.map((day) => {
                  const key = format(day, 'yyyy-MM-dd');
                  const ev = eventsByDate.get(key);
                  const inMonth = isSameMonth(day, currentMonth);
                  const isToday = isSameDay(day, new Date());
                  const isSelected = isSameDay(day, selectedDate);
                  const hasOverdue = (ev?.overdueCount ?? 0) > 0;
                  const hasDue = (ev?.debtsDue.length ?? 0) > 0;
                  const hasPay = (ev?.paymentsReceived.length ?? 0) > 0;

                  return (
                    <button
                      key={key}
                      type="button"
                      onClick={() => setSelectedDate(day)}
                      className={cn(
                        'min-h-[58px] sm:min-h-[76px] rounded-xl border p-1.5 sm:p-2 text-left flex flex-col justify-between transition-all',
                        inMonth ? 'bg-card border-border/70' : 'bg-secondary/30 border-transparent opacity-50',
                        isSelected && 'ring-2 ring-primary border-primary bg-primary/5',
                        !isSelected && 'hover:border-primary/40 hover:bg-accent/40'
                      )}
                    >
                      <div className="flex items-center justify-between">
                        <span
                          className={cn(
                            'inline-flex h-6 w-6 items-center justify-center rounded-full text-xs font-semibold tabular-nums',
                            isToday
                              ? 'bg-primary text-white'
                              : isSelected
                              ? 'text-primary font-bold'
                              : 'text-foreground'
                          )}
                        >
                          {format(day, 'd')}
                        </span>
                        {hasOverdue && (
                          <AlertTriangle className="h-3.5 w-3.5 text-destructive shrink-0" />
                        )}
                      </div>

                      <div className="flex flex-wrap items-center gap-1 mt-1">
                        {hasOverdue && (
                          <span className="h-2 w-2 rounded-full bg-red-500" title="Overdue debt" />
                        )}
                        {hasDue && !hasOverdue && (
                          <span className="h-2 w-2 rounded-full bg-amber-500" title="Debt due" />
                        )}
                        {hasPay && (
                          <span className="h-2 w-2 rounded-full bg-emerald-500" title="Payment received" />
                        )}
                        {(ev?.debtsDue.length ?? 0) + (ev?.paymentsReceived.length ?? 0) > 0 && (
                          <span className="hidden sm:inline text-[10px] font-medium text-muted-foreground tabular-nums">
                            {(ev?.debtsDue.length ?? 0) + (ev?.paymentsReceived.length ?? 0)}
                          </span>
                        )}
                      </div>
                    </button>
                  );
                })}
              </div>

              <div className="mt-4 flex flex-wrap items-center gap-4 text-xs text-muted-foreground border-t border-border pt-3">
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-red-500" /> Overdue Debt
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-amber-500" /> Upcoming Due Date
                </span>
                <span className="inline-flex items-center gap-1.5">
                  <span className="h-2.5 w-2.5 rounded-full bg-emerald-500" /> Payment Collected
                </span>
              </div>
            </div>
          )}
        </Card>

        {/* Selected Day Agenda */}
        <Card className="xl:col-span-4 flex flex-col">
          <CardHeader className="border-b border-border pb-3">
            <CardTitle className="text-base">{format(selectedDate, 'EEEE, MMM d, yyyy')}</CardTitle>
          </CardHeader>
          <CardContent className="p-4 space-y-4 flex-1">
            {selectedEvents.debtsDue.length === 0 && selectedEvents.paymentsReceived.length === 0 ? (
              <div className="py-10 text-center text-xs text-muted-foreground space-y-2">
                <CalendarIcon className="h-7 w-7 mx-auto opacity-40" />
                <p>No debt deadlines or payments recorded on this date.</p>
              </div>
            ) : (
              <>
                {selectedEvents.debtsDue.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Debt Deadlines ({selectedEvents.debtsDue.length})
                    </p>
                    {selectedEvents.debtsDue.map((d) => (
                      <div
                        key={d.id}
                        className="rounded-xl border border-border bg-secondary/30 p-3 space-y-2"
                      >
                        <div className="flex items-start justify-between gap-2">
                          <div className="min-w-0">
                            <Link
                              to={`/customers/${d.customerId}`}
                              className="text-sm font-semibold text-foreground hover:text-primary truncate block"
                            >
                              {d.customerName}
                            </Link>
                            <p className="text-xs text-muted-foreground truncate">
                              {d.debtCode} • {d.description}
                            </p>
                          </div>
                          <StatusBadge status={d.isOverdue ? 'OVERDUE' : d.paymentStatus} />
                        </div>
                        <div className="flex items-center justify-between pt-1">
                          <span className="text-sm font-bold tabular-nums text-foreground">
                            {formatMoney(d.remainingAmountMinor, currency, minorDigits)}
                          </span>
                          {d.remainingAmountMinor > 0 && (
                            <div className="flex gap-1.5">
                              <Button
                                size="sm"
                                variant="outline"
                                className="h-7 px-2 text-xs"
                                onClick={() =>
                                  setWaTarget({
                                    customer: {
                                      id: d.customerId,
                                      fullName: d.customerName,
                                      phone: d.customerPhone,
                                      outstandingBalanceMinor: d.remainingAmountMinor,
                                    },
                                    debtId: d.id,
                                    type: d.isOverdue ? 'OVERDUE' : 'UPCOMING',
                                  })
                                }
                              >
                                <MessageSquare className="h-3 w-3 text-primary" />
                              </Button>
                              <Button
                                size="sm"
                                className="h-7 px-2.5 text-xs"
                                onClick={() => setPayTarget({ customerId: d.customerId, debtId: d.id })}
                              >
                                Pay
                              </Button>
                            </div>
                          )}
                        </div>
                      </div>
                    ))}
                  </div>
                )}

                {selectedEvents.paymentsReceived.length > 0 && (
                  <div className="space-y-2">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
                      Payments Received ({selectedEvents.paymentsReceived.length})
                    </p>
                    {selectedEvents.paymentsReceived.map((p) => (
                      <div
                        key={p.id}
                        className="rounded-xl border border-emerald-200 dark:border-emerald-900 bg-emerald-50/50 dark:bg-emerald-950/20 p-3 flex items-center justify-between gap-2"
                      >
                        <div className="min-w-0">
                          <Link
                            to={`/customers/${p.customerId}`}
                            className="text-sm font-semibold text-foreground hover:text-primary truncate block"
                          >
                            {p.customerName}
                          </Link>
                          <p className="text-xs text-muted-foreground">
                            {p.receiptNumber} • {p.method.replace('_', ' ')}
                          </p>
                        </div>
                        <button
                          type="button"
                          onClick={() => setReceiptId(p.id)}
                          className="text-sm font-bold tabular-nums text-emerald-600 dark:text-emerald-400 hover:underline shrink-0"
                        >
                          +{formatMoney(p.amountMinor, currency, minorDigits)}
                        </button>
                      </div>
                    ))}
                  </div>
                )}
              </>
            )}
          </CardContent>
        </Card>
      </div>

      <DebtFormDialog open={debtOpen} onOpenChange={setDebtOpen} />
      <PaymentFormDialog
        open={Boolean(payTarget)}
        onOpenChange={(v) => !v && setPayTarget(null)}
        defaultCustomerId={payTarget?.customerId || undefined}
        defaultDebtId={payTarget?.debtId}
        onPaymentSuccess={(pid) => setReceiptId(pid)}
      />
      <ReceiptDialog
        paymentId={receiptId}
        open={Boolean(receiptId)}
        onOpenChange={(v) => !v && setReceiptId(null)}
      />
      <WhatsAppReminderDialog
        open={Boolean(waTarget)}
        onOpenChange={(v) => !v && setWaTarget(null)}
        customer={waTarget?.customer ?? null}
        debtId={waTarget?.debtId}
        type={waTarget?.type}
      />
    </div>
  );
}
