import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { AlertTriangle, CreditCard, MessageSquare } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, PaginationBar, StatusBadge } from '@/components/shared/StatusBadge';
import { PageHeader, SubNavTabs } from '@/components/shared/PageHeader';
import { PaymentFormDialog } from '@/components/forms/PaymentFormDialog';
import { ReceiptDialog } from '@/components/forms/ReceiptDialog';
import { WhatsAppReminderDialog } from '@/components/forms/WhatsAppReminderDialog';
import { useGetDebtsQuery, useGetMeQuery } from '@/services/api';
import { formatMoney } from '@/utils/money';

export function OverdueDebtsPage() {
  const { t } = useTranslation();
  const { data: meRes } = useGetMeQuery();
  const currency = meRes?.data.business?.currency ?? 'USD';
  const minorDigits = meRes?.data.business?.minorUnitDigits ?? 2;

  const [page, setPage] = useState(1);
  const [payTarget, setPayTarget] = useState<{ customerId: string; debtId: string } | null>(null);
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [waTarget, setWaTarget] = useState<any>(null);

  const { data: res, isLoading } = useGetDebtsQuery({ page, limit: 25, overdueOnly: 'true' });
  const debts = res?.data ?? [];
  const meta = res?.meta;

  const totalOverdueMinor = debts.reduce((s, d) => s + d.remainingAmountMinor, 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('nav.overdue')}
        subtitle={`Calculated in business timezone (${meRes?.data.business?.timezone ?? 'Africa/Mogadishu'}).`}
        actions={
          <div className="rounded-xl border border-red-200 dark:border-red-900 bg-red-50 dark:bg-red-950/40 px-4 py-1.5 text-right">
            <p className="text-[10px] font-semibold uppercase text-red-700 dark:text-red-300">
              Overdue Total
            </p>
            <p className="font-heading text-base font-bold tabular-nums text-red-700 dark:text-red-300">
              {formatMoney(totalOverdueMinor, currency, minorDigits)}
            </p>
          </div>
        }
      />

      <SubNavTabs
        items={[
          { to: '/debts', label: t('nav.debts') },
          { to: '/overdue', label: t('nav.overdue') },
          { to: '/reminders', label: t('nav.reminders') },
        ]}
      />

      {isLoading ? (
        <Skeleton className="h-64 rounded-2xl" />
      ) : debts.length === 0 ? (
        <EmptyState
          icon={AlertTriangle}
          title="No overdue debts"
          description="Great job! All active debts with due dates are currently within their deadline."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-secondary/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Debt</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3">Days Late</th>
                  <th className="px-4 py-3 text-right">Remaining</th>
                  <th className="px-4 py-3">Payment Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {debts.map((d) => (
                  <tr key={d.id} className="hover:bg-accent/40">
                    <td className="px-4 py-3">
                      <p className="font-mono text-xs font-semibold">{d.debtCode}</p>
                      <p className="text-xs text-muted-foreground truncate max-w-[200px]">
                        {d.description}
                      </p>
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        to={`/customers/${d.customerId}`}
                        className="font-medium text-foreground hover:text-primary"
                      >
                        {d.customerName}
                      </Link>
                      <p className="text-xs text-muted-foreground">{d.customerPhone}</p>
                    </td>
                    <td className="px-4 py-3 text-xs tabular-nums text-muted-foreground">
                      {d.dueDateLocal}
                    </td>
                    <td className="px-4 py-3">
                      <span className="inline-flex rounded-full bg-red-100 dark:bg-red-950 px-2.5 py-0.5 text-xs font-bold text-red-700 dark:text-red-300 tabular-nums">
                        {d.daysOverdue}d overdue
                      </span>
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-bold text-destructive">
                      {formatMoney(d.remainingAmountMinor, currency, minorDigits)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={d.paymentStatus} />
                    </td>
                    <td className="px-4 py-3 text-right space-x-1">
                      <Button
                        size="sm"
                        variant="outline"
                        onClick={() =>
                          setWaTarget({
                            customer: {
                              id: d.customerId,
                              fullName: d.customerName,
                              phone: d.customerPhone,
                              outstandingBalanceMinor: d.remainingAmountMinor,
                            },
                            debtId: d.id,
                          })
                        }
                      >
                        <MessageSquare className="h-3.5 w-3.5 text-primary" />
                        Remind
                      </Button>
                      <Button
                        size="sm"
                        onClick={() => setPayTarget({ customerId: d.customerId, debtId: d.id })}
                      >
                        <CreditCard className="h-3.5 w-3.5" />
                        Pay
                      </Button>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="md:hidden divide-y divide-border">
            {debts.map((d) => (
              <div key={d.id} className="p-4 space-y-2.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link to={`/customers/${d.customerId}`} className="font-semibold text-foreground truncate block">
                      {d.customerName}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {d.debtCode} • Due {d.dueDateLocal}
                    </p>
                  </div>
                  <span className="inline-flex rounded-full bg-red-100 dark:bg-red-950 px-2 py-0.5 text-[11px] font-bold text-red-700 dark:text-red-300 shrink-0 tabular-nums">
                    {d.daysOverdue}d late
                  </span>
                </div>
                <div className="flex items-center justify-between pt-1">
                  <span className="text-sm font-bold tabular-nums text-destructive">
                    {formatMoney(d.remainingAmountMinor, currency, minorDigits)}
                  </span>
                  <div className="flex items-center gap-1.5">
                    <Button
                      size="sm"
                      variant="outline"
                      className="h-8 px-2.5 text-xs"
                      onClick={() =>
                        setWaTarget({
                          customer: {
                            id: d.customerId,
                            fullName: d.customerName,
                            phone: d.customerPhone,
                            outstandingBalanceMinor: d.remainingAmountMinor,
                          },
                          debtId: d.id,
                        })
                      }
                    >
                      <MessageSquare className="h-3.5 w-3.5 text-primary" />
                      Remind
                    </Button>
                    <Button
                      size="sm"
                      className="h-8 px-3 text-xs"
                      onClick={() => setPayTarget({ customerId: d.customerId, debtId: d.id })}
                    >
                      Pay
                    </Button>
                  </div>
                </div>
              </div>
            ))}
          </div>
          {meta && (
            <PaginationBar
              page={meta.page}
              totalPages={meta.totalPages}
              total={meta.total}
              onPageChange={setPage}
            />
          )}
        </Card>
      )}

      <PaymentFormDialog
        open={Boolean(payTarget)}
        onOpenChange={(v) => !v && setPayTarget(null)}
        defaultCustomerId={payTarget?.customerId}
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
        type="OVERDUE"
      />
    </div>
  );
}
