import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { CreditCard, Plus, Receipt, RotateCcw, Search } from 'lucide-react';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, PaginationBar, StatusBadge } from '@/components/shared/StatusBadge';
import { PageHeader, SubNavTabs } from '@/components/shared/PageHeader';
import { PaymentFormDialog } from '@/components/forms/PaymentFormDialog';
import { ReceiptDialog } from '@/components/forms/ReceiptDialog';
import { ReversalDialog } from '@/components/forms/ReversalDialog';
import { useGetMeQuery, useGetPaymentsQuery } from '@/services/api';
import { formatMoney } from '@/utils/money';

export function PaymentsPage() {
  const { t } = useTranslation();
  const { data: meRes } = useGetMeQuery();
  const user = meRes?.data.user;
  const currency = meRes?.data.business?.currency ?? 'USD';
  const minorDigits = meRes?.data.business?.minorUnitDigits ?? 2;

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [method, setMethod] = useState('');
  const [includeReversed, setIncludeReversed] = useState(false);

  const [paymentOpen, setPaymentOpen] = useState(false);
  const [receiptId, setReceiptId] = useState<string | null>(null);
  const [reversalTarget, setReversalTarget] = useState<any>(null);

  const { data: res, isLoading } = useGetPaymentsQuery({
    page,
    limit: 20,
    search: search.trim() || undefined,
    method: method || undefined,
    includeReversed: includeReversed ? 'true' : 'false',
  });

  const payments = res?.data ?? [];
  const meta = res?.meta;

  const totalCollectedOnPage = payments
    .filter((p) => !p.isReversed)
    .reduce((s, p) => s + p.amountMinor, 0);

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('nav.payments')}
        subtitle="Record manual payments across EVC Plus, Zaad, Sahal, Cash, and Bank Transfer with instant PDF receipts."
        actions={
          <Button size="sm" onClick={() => setPaymentOpen(true)}>
            <Plus className="h-4 w-4" />
            {t('actions.recordPayment')}
          </Button>
        }
      />

      <SubNavTabs
        items={[
          { to: '/payments', label: t('nav.payments') },
          { to: '/transactions', label: t('nav.transactions') },
        ]}
      />

      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <Card className="p-4 border-t-[3px] border-t-primary">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {t('nav.payments')}
          </p>
          <p className="mt-1 font-heading text-xl font-bold tabular-nums text-foreground">
            {meta?.total ?? payments.length}
          </p>
        </Card>
        <Card className="p-4 border-t-[3px] border-t-emerald-500">
          <p className="text-[11px] font-semibold uppercase tracking-wider text-muted-foreground">
            {t('dashboard.totalPaymentsReceived')}
          </p>
          <p className="mt-1 font-heading text-xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {formatMoney(totalCollectedOnPage, currency, minorDigits)}
          </p>
        </Card>
      </div>

      <Card className="p-4">
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 items-center">
          <div className="relative">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9"
              placeholder="Search payment ID, receipt #, or reference..."
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>
          <select
            value={method}
            onChange={(e) => {
              setMethod(e.target.value);
              setPage(1);
            }}
            className="h-10 rounded-lg border border-input bg-background px-3 text-sm"
          >
            <option value="">All Payment Methods</option>
            <option value="EVC_PLUS">EVC Plus</option>
            <option value="ZAAD">Zaad</option>
            <option value="SAHAL">Sahal</option>
            <option value="CASH">Cash</option>
            <option value="BANK_TRANSFER">Bank Transfer</option>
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
            {includeReversed ? 'Showing Reversed Payments' : 'Show Reversed Payments'}
          </button>
        </div>
      </Card>

      {isLoading ? (
        <Skeleton className="h-64 rounded-2xl" />
      ) : payments.length === 0 ? (
        <EmptyState
          icon={CreditCard}
          title="No payments recorded yet"
          description="Record a customer payment to automatically allocate against unpaid debts."
          action={
            <Button size="sm" onClick={() => setPaymentOpen(true)}>
              <Plus className="h-4 w-4" />
              Record Payment
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-secondary/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Payment / Receipt</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Method</th>
                  <th className="px-4 py-3">Reference</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {payments.map((p) => (
                  <tr key={p.id} className="hover:bg-accent/40">
                    <td className="px-4 py-3">
                      <p className="font-mono text-xs font-semibold">{p.paymentCode}</p>
                      <p className="font-mono text-[11px] text-muted-foreground">{p.receiptNumber}</p>
                    </td>
                    <td className="px-4 py-3">
                      <Link
                        to={`/customers/${p.customerId}`}
                        className="font-medium text-foreground hover:text-primary"
                      >
                        {p.customerName}
                      </Link>
                      <p className="text-xs text-muted-foreground">{p.customerCode}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {new Date(p.paidAt).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 text-xs">{p.method.replace('_', ' ')}</td>
                    <td className="px-4 py-3 text-xs font-mono text-muted-foreground">
                      {p.reference || '—'}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-bold text-emerald-600 dark:text-emerald-400">
                      {formatMoney(p.amountMinor, currency, minorDigits)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={p.isReversed ? 'REVERSED' : 'COMPLETED'} />
                    </td>
                    <td className="px-4 py-3 text-right space-x-1">
                      <Button variant="ghost" size="sm" onClick={() => setReceiptId(p.id)}>
                        <Receipt className="h-3.5 w-3.5" />
                        Receipt
                      </Button>
                      {user?.role === 'OWNER' && !p.isReversed && (
                        <Button
                          variant="ghost"
                          size="sm"
                          className="text-destructive"
                          onClick={() =>
                            setReversalTarget({
                              type: 'PAYMENT',
                              id: p.id,
                              code: p.paymentCode,
                              amountLabel: formatMoney(p.amountMinor, currency, minorDigits),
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
            {payments.map((p) => (
              <div key={p.id} className="p-4 space-y-2">
                <div className="flex justify-between">
                  <div>
                    <Link to={`/customers/${p.customerId}`} className="font-semibold text-foreground">
                      {p.customerName}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {p.receiptNumber} • {p.method.replace('_', ' ')}
                    </p>
                  </div>
                  <span className="tabular-nums font-bold text-emerald-600">
                    {formatMoney(p.amountMinor, currency, minorDigits)}
                  </span>
                </div>
                <div className="flex justify-between items-center">
                  <StatusBadge status={p.isReversed ? 'REVERSED' : 'COMPLETED'} />
                  <Button size="sm" variant="outline" onClick={() => setReceiptId(p.id)}>
                    View Receipt
                  </Button>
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
        open={paymentOpen}
        onOpenChange={setPaymentOpen}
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
