import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { ArrowLeftRight } from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, PaginationBar, StatusBadge } from '@/components/shared/StatusBadge';
import { PageHeader, SubNavTabs } from '@/components/shared/PageHeader';
import { useGetMeQuery, useGetTransactionsQuery } from '@/services/api';
import { formatMoney } from '@/utils/money';

export function TransactionsPage() {
  const { t } = useTranslation();
  const { data: meRes } = useGetMeQuery();
  const currency = meRes?.data.business?.currency ?? 'USD';
  const minorDigits = meRes?.data.business?.minorUnitDigits ?? 2;

  const [page, setPage] = useState(1);
  const [type, setType] = useState('ALL');

  const { data: res, isLoading } = useGetTransactionsQuery({ page, limit: 25, type });
  const items = res?.data ?? [];
  const meta = res?.meta;

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('nav.transactions')}
        subtitle="Unified auditable ledger of all debts, payments, and authorized reversals."
        actions={
          <select
            value={type}
            onChange={(e) => {
              setType(e.target.value);
              setPage(1);
            }}
            className="h-9 rounded-lg border border-input bg-card px-3 text-sm w-44"
          >
            <option value="ALL">All Types</option>
            <option value="DEBT">Debts Only</option>
            <option value="PAYMENT">Payments Only</option>
            <option value="REVERSAL">Reversals Only</option>
          </select>
        }
      />

      <SubNavTabs
        items={[
          { to: '/payments', label: t('nav.payments') },
          { to: '/transactions', label: t('nav.transactions') },
        ]}
      />

      {isLoading ? (
        <Skeleton className="h-64 rounded-2xl" />
      ) : items.length === 0 ? (
        <EmptyState
          icon={ArrowLeftRight}
          title="No transactions found"
          description="Financial events will appear here in strict chronological order."
        />
      ) : (
        <Card className="overflow-hidden">
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-secondary/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Date</th>
                  <th className="px-4 py-3">Code</th>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Description</th>
                  <th className="px-4 py-3 text-right">Amount</th>
                  <th className="px-4 py-3">Status</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((tx: any) => (
                  <tr key={`${tx.type}-${tx.id}`} className="hover:bg-accent/40">
                    <td className="px-4 py-3 text-xs tabular-nums text-muted-foreground whitespace-nowrap">
                      {new Date(tx.date).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3 font-mono text-xs font-semibold">{tx.code}</td>
                    <td className="px-4 py-3">
                      <Link
                        to={`/customers/${tx.customerId}`}
                        className="font-medium text-foreground hover:text-primary"
                      >
                        {tx.customerName}
                      </Link>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground max-w-md truncate">
                      {tx.description}
                    </td>
                    <td
                      className={`px-4 py-3 text-right tabular-nums font-semibold ${
                        tx.direction === 'CREDIT'
                          ? 'text-emerald-600 dark:text-emerald-400'
                          : 'text-foreground'
                      }`}
                    >
                      {tx.direction === 'CREDIT' ? '-' : '+'}
                      {formatMoney(tx.amountMinor, currency, minorDigits)}
                    </td>
                    <td className="px-4 py-3">
                      <StatusBadge status={tx.status} />
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          <div className="md:hidden divide-y divide-border">
            {items.map((tx: any) => (
              <div key={`${tx.type}-${tx.id}`} className="p-4 space-y-1.5">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <Link to={`/customers/${tx.customerId}`} className="font-semibold text-foreground truncate block">
                      {tx.customerName}
                    </Link>
                    <p className="text-xs text-muted-foreground">
                      {tx.code} • {new Date(tx.date).toLocaleDateString()}
                    </p>
                  </div>
                  <span
                    className={`text-sm font-bold tabular-nums shrink-0 ${
                      tx.direction === 'CREDIT'
                        ? 'text-emerald-600 dark:text-emerald-400'
                        : 'text-foreground'
                    }`}
                  >
                    {tx.direction === 'CREDIT' ? '-' : '+'}
                    {formatMoney(tx.amountMinor, currency, minorDigits)}
                  </span>
                </div>
                <div className="flex items-center justify-between gap-2">
                  <p className="text-xs text-muted-foreground truncate">{tx.description}</p>
                  <StatusBadge status={tx.status} />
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
    </div>
  );
}
