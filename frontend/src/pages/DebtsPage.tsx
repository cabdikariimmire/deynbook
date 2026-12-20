import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { BookOpen, CreditCard, Plus, RotateCcw, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, PaginationBar, StatusBadge } from '@/components/shared/StatusBadge';
import { PageHeader, SubNavTabs } from '@/components/shared/PageHeader';
import { DebtFormDialog } from '@/components/forms/DebtFormDialog';
import { PaymentFormDialog } from '@/components/forms/PaymentFormDialog';
import { ReceiptDialog } from '@/components/forms/ReceiptDialog';
import { ReversalDialog } from '@/components/forms/ReversalDialog';
import { useGetDebtsQuery, useGetMeQuery } from '@/services/api';
import { formatMoney } from '@/utils/money';

export function DebtsPage() {
  const { t } = useTranslation();
  const { data: meRes } = useGetMeQuery();
  const user = meRes?.data.user;
  const currency = meRes?.data.business?.currency ?? 'USD';
  const minorDigits = meRes?.data.business?.minorUnitDigits ?? 2;

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [paymentStatus, setPaymentStatus] = useState('');
  const [category, setCategory] = useState('');
  const [includeReversed, setIncludeReversed] = useState(false);

  const [debtOpen, setDebtOpen] = useState(false);
  const [payTarget, setPayTarget] = useState<{ customerId: string; debtId: string } | null>(null);
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [reversalTarget, setReversalTarget] = useState<any>(null);

  const { data: res, isLoading } = useGetDebtsQuery({
    page,
    limit: 20,
    search: search.trim() || undefined,
    paymentStatus: paymentStatus || undefined,
    category: category || undefined,
    includeReversed: includeReversed ? 'true' : 'false',
  });

  const debts = res?.data ?? [];
  const meta = res?.meta;

  const totalRemaining = debts.filter((d) => !d.isReversed).reduce((s, d) => s + d.remainingAmountMinor, 0);
  const overdueCount = debts.filter((d) => d.isOverdue).length;

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('nav.debts')}
        subtitle="Track issued debts, categories, payment statuses, and independent overdue deadlines."
        actions={
          <Button size="sm" onClick={() => setDebtOpen(true)}>
            <Plus className="h-4 w-4" />
            {t('actions.addDebt')}
          </Button>
        }
      />

      <SubNavTabs
        items={[
          { to: '/debts', label: t('nav.debts') },
          { to: '/overdue', label: t('nav.overdue') },
          { to: '/reminders', label: t('nav.reminders') },
        ]}
      />

      <div className="grid grid-cols-1 sm:grid-cols-3 gap-3">
        <Card className="p-4 border-t-[3px] border-t-blue-500">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {t('nav.debts')}
          </p>
          <p className="mt-1 font-heading text-xl font-bold tabular-nums text-foreground">
            {meta?.total ?? debts.length}
          </p>
        </Card>
        <Card className="p-4 border-t-[3px] border-t-amber-500">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {t('dashboard.outstandingBalance')}
          </p>
          <p className="mt-1 font-heading text-xl font-bold tabular-nums text-foreground">
            {formatMoney(totalRemaining, currency, minorDigits)}
          </p>
        </Card>
        <Card className="p-4 border-t-[3px] border-t-red-500">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {t('nav.overdue')}
          </p>
          <p className="mt-1 font-heading text-xl font-bold tabular-nums text-destructive">
            {overdueCount}
          </p>
        </Card>
      </div>

      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3 items-center">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search debt ID or description..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <select
            value={paymentStatus}
            onChange={(e) => {
              setPaymentStatus(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
          >
            <option value="">All Payment Statuses</option>
            <option value="UNPAID">Unpaid</option>
            <option value="PARTIAL">Partially Paid</option>
            <option value="PAID">Paid</option>
          </select>
          <select
            value={category}
            onChange={(e) => {
              setCategory(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
          >
            <option value="">All Categories</option>
            <option value="PRODUCT_PURCHASE">Product Purchase</option>
            <option value="CASH_LOAN">Cash Loan</option>
            <option value="SERVICE">Service</option>
            <option value="OTHER">Other</option>
          </select>
          <button
            type="button"
            onClick={() => {
              setIncludeReversed((v) => !v);
              setPage(1);
            }}
            className={`h-10 rounded-lg border px-3 text-xs font-medium text-left transition-colors ${
              includeReversed
                ? 'border-primary bg-primary/10 text-primary'
                : 'border-input bg-background text-muted-foreground hover:text-foreground'
            }`}
          >
            {includeReversed ? 'Showing Reversed Debts' : 'Show Reversed Debts'}
          </button>
        </div>
      </Card>

      {isLoading ? (
        <Skeleton className="h-64 rounded-2xl" />
      ) : debts.length === 0 ? (
        <EmptyState
          icon={BookOpen}
          title="No debts recorded"
          description="Issue a customer debt to start tracking balances and deadlines."
          action={
            <Button size="sm" onClick={() => setDebtOpen(true)}>
              <Plus className="h-4 w-4" />
              Add Debt
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-secondary/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Debt ID</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3">Due Date</th>
                  <th className="px-4 py-3 text-right">Original</th>
                  <th className="px-4 py-3 text-right">Remaining</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {debts.map((d) => (
                  <tr key={d.id} className="hover:bg-accent/40">
                    <td className="px-4 py-3 font-mono text-xs font-semibold">{d.debtCode}</td>
                    <td className="px-4 py-3">
                      <Link
                        to={`/customers/${d.customerId}`}
                        className="font-medium text-foreground hover:text-primary"
                      >
                        {d.customerName}
                      </Link>
                      <p className="text-xs text-muted-foreground">{d.customerCode}</p>
                    </td>
                    <td className="px-4 py-3 max-w-xs truncate">{d.description}</td>
                    <td className="px-4 py-3 text-xs">
                      {d.dueDateLocal ? (
                        <span className={d.isOverdue ? 'text-destructive font-semibold' : 'text-muted-foreground'}>
                          {d.dueDateLocal} {d.isOverdue ? `(${d.daysOverdue}d)` : ''}
                        </span>
                      ) : (
                        'No due date'
                      )}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatMoney(d.originalAmountMinor, currency, minorDigits)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-bold">
                      {formatMoney(d.remainingAmountMinor, currency, minorDigits)}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        <StatusBadge status={d.isReversed ? 'REVERSED' : d.paymentStatus} />
                        {d.isOverdue && <StatusBadge status="OVERDUE" />}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right space-x-1">
                      {!d.isReversed && d.remainingAmountMinor > 0 && (
                        <Button
                          variant="ghost"
                          size="sm"
                          onClick={() => setPayTarget({ customerId: d.customerId, debtId: d.id })}
                        >
                          <CreditCard className="h-3.5 w-3.5 text-primary" />
                          Pay
                        </Button>
                      )}
                      {user?.role === 'OWNER' && !d.isReversed && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive"
                          onClick={() =>
                            setReversalTarget({
                              type: 'DEBT',
                              id: d.id,
                              code: d.debtCode,
                              amountLabel: formatMoney(d.originalAmountMinor, currency, minorDigits),
                            })
                          }
                        >
                          <RotateCcw className="h-3.5 w-3.5" />
                        </Button>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="md:hidden divide-y divide-border">
            {debts.map((d) => (
              <div key={d.id} className="p-4 space-y-2">
                <div className="flex justify-between items-start">
                  <div>
                    <Link to={`/customers/${d.customerId}`} className="font-semibold text-foreground">
                      {d.customerName}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {d.debtCode} • {d.description}
                    </p>
                  </div>
                  <StatusBadge status={d.isReversed ? 'REVERSED' : d.paymentStatus} />
                </div>
                <div className="flex justify-between text-xs pt-1">
                  <span className="text-muted-foreground">
                    Remaining: <strong className="tabular-nums text-foreground">{formatMoney(d.remainingAmountMinor, currency, minorDigits)}</strong>
                  </span>
                  {!d.isReversed && d.remainingAmountMinor > 0 && (
                    <Button
                      size="sm"
                      variant="outline"
                      onClick={() => setPayTarget({ customerId: d.customerId, debtId: d.id })}
                    >
                      Pay Debt
                    </Button>
                  )}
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

      <DebtFormDialog open={debtOpen} onOpenChange={setDebtOpen} />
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
      <ReversalDialog
        open={Boolean(reversalTarget)}
        onOpenChange={(v) => !v && setReversalTarget(null)}
        target={reversalTarget}
      />
    </div>
  );
}
