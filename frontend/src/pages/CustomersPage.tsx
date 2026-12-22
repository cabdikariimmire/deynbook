import { useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import {
  Archive,
  Download,
  Edit,
  Eye,
  Plus,
  RotateCcw,
  Search,
  Users,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
import { Skeleton } from '@/components/ui/skeleton';
import { EmptyState, PaginationBar, StatusBadge } from '@/components/shared/StatusBadge';
import { PageHeader } from '@/components/shared/PageHeader';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import { CustomerFormDialog } from '@/components/forms/CustomerFormDialog';
import {
  useArchiveCustomerMutation,
  useGetCustomersQuery,
  useGetMeQuery,
  useRestoreCustomerMutation,
} from '@/services/api';
import { formatMoney } from '@/utils/money';
import type { CustomerItem } from '@/types';

export function CustomersPage() {
  const { t } = useTranslation();
  const { data: meRes } = useGetMeQuery();
  const user = meRes?.data.user;
  const currency = meRes?.data.business?.currency ?? 'USD';
  const minorDigits = meRes?.data.business?.minorUnitDigits ?? 2;

  const [page, setPage] = useState(1);
  const [search, setSearch] = useState('');
  const [statusFilter, setStatusFilter] = useState<'ACTIVE' | 'ARCHIVED'>('ACTIVE');
  const [debtFilter, setDebtFilter] = useState<'ALL' | 'HAS_BALANCE' | 'OVERDUE' | 'SETTLED'>('ALL');
  const [sortBy, setSortBy] = useState('outstandingBalanceMinor');
  const [sortDir, setSortDir] = useState<'asc' | 'desc'>('desc');

  const [formOpen, setFormOpen] = useState(false);
  const [editingCustomer, setEditingCustomer] = useState<CustomerItem | null>(null);
  const [confirmTarget, setConfirmTarget] = useState<{
    customer: CustomerItem;
    action: 'archive' | 'restore';
  } | null>(null);

  const { data: res, isLoading } = useGetCustomersQuery({
    page,
    limit: 15,
    search: search.trim() || undefined,
    status: statusFilter,
    debtStatus: debtFilter,
    sortBy,
    sortDir,
  });

  const [archiveCustomer, { isLoading: archiving }] = useArchiveCustomerMutation();
  const [restoreCustomer, { isLoading: restoring }] = useRestoreCustomerMutation();

  const customers = res?.data ?? [];
  const meta = res?.meta;
  const canManageStatus = user?.role === 'OWNER' || user?.role === 'MANAGER';

  const handleConfirmStatus = async () => {
    if (!confirmTarget) return;
    try {
      if (confirmTarget.action === 'archive') {
        await archiveCustomer(confirmTarget.customer.id).unwrap();
        toast.success(`${confirmTarget.customer.fullName} archived.`);
      } else {
        await restoreCustomer(confirmTarget.customer.id).unwrap();
        toast.success(`${confirmTarget.customer.fullName} restored.`);
      }
      setConfirmTarget(null);
    } catch (err: any) {
      toast.error(err?.data?.error?.message || 'Action failed.');
    }
  };

  const totalBalanceOnPage = customers.reduce((s, c) => s + c.outstandingBalanceMinor, 0);
  const overdueOnPage = customers.filter((c) => c.hasOverdue).length;

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('nav.customers')}
        subtitle={t('customers.subtitle')}
        actions={
          <>
            {canManageStatus && (
              <Button variant="outline" size="sm" asChild>
                <a href="/api/v1/customers/export.xlsx" target="_blank" rel="noreferrer">
                  <Download className="h-4 w-4" />
                  {t('actions.exportExcel')}
                </a>
              </Button>
            )}
            <Button
              size="sm"
              onClick={() => {
                setEditingCustomer(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              {t('actions.addCustomer')}
            </Button>
          </>
        }
      />

      {/* Mini Summary Strip — 3 cards in 1 row on mobile & desktop */}
      <div className="grid grid-cols-3 gap-2 sm:gap-3">
        <Card className="p-2.5 sm:p-4 border-t-[3px] border-t-primary">
          <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide text-muted-foreground truncate">
            {t('nav.customers')}
          </p>
          <p className="mt-1 font-heading text-base sm:text-xl font-bold tabular-nums text-foreground">
            {meta?.total ?? customers.length}
          </p>
        </Card>
        <Card className="p-2.5 sm:p-4 border-t-[3px] border-t-amber-500">
          <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide text-muted-foreground truncate">
            {t('dashboard.outstandingBalance')}
          </p>
          <p className="mt-1 font-heading text-sm sm:text-xl font-bold tabular-nums text-foreground truncate">
            {formatMoney(totalBalanceOnPage, currency, minorDigits)}
          </p>
        </Card>
        <Card className="p-2.5 sm:p-4 border-t-[3px] border-t-red-500">
          <p className="text-[10px] sm:text-[11px] font-semibold uppercase tracking-wide text-muted-foreground truncate">
            {t('nav.overdue')}
          </p>
          <p className="mt-1 font-heading text-base sm:text-xl font-bold tabular-nums text-destructive">
            {overdueOnPage}
          </p>
        </Card>
      </div>

      {/* Filters — sleek compact search + quick pills on mobile, full bar on desktop */}
      <Card className="p-2.5 sm:p-4 space-y-2.5">
        <div className="flex items-center gap-2">
          <div className="relative flex-1">
            <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
            <Input
              className="pl-9 h-9 sm:h-10 text-sm"
              placeholder={t('actions.searchCustomers')}
              value={search}
              onChange={(e) => {
                setSearch(e.target.value);
                setPage(1);
              }}
            />
          </div>

          <select
            value={`${sortBy}:${sortDir}`}
            onChange={(e) => {
              const [f, d] = e.target.value.split(':');
              setSortBy(f);
              setSortDir(d as 'asc' | 'desc');
              setPage(1);
            }}
            aria-label="Sort"
            className="h-9 sm:h-10 max-w-[130px] sm:max-w-none rounded-lg border border-input bg-background px-2 text-xs sm:text-sm"
          >
            <option value="outstandingBalanceMinor:desc">{t('customers.highestBalance')}</option>
            <option value="outstandingBalanceMinor:asc">{t('customers.lowestBalance')}</option>
            <option value="fullName:asc">{t('customers.nameAsc')}</option>
            <option value="createdAt:desc">{t('customers.newestAdded')}</option>
          </select>
        </div>

        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          {(
            [
              { key: 'ALL', label: t('customers.allStatuses'), status: 'ACTIVE' as const, debt: 'ALL' as const },
              { key: 'HAS_BALANCE', label: t('customers.hasBalance'), status: 'ACTIVE' as const, debt: 'HAS_BALANCE' as const },
              { key: 'OVERDUE', label: t('customers.overdue'), status: 'ACTIVE' as const, debt: 'OVERDUE' as const },
              { key: 'SETTLED', label: t('customers.settled'), status: 'ACTIVE' as const, debt: 'SETTLED' as const },
              { key: 'ARCHIVED', label: t('customers.archived'), status: 'ARCHIVED' as const, debt: 'ALL' as const },
            ]
          ).map((pill) => {
            const active =
              pill.status === 'ARCHIVED'
                ? statusFilter === 'ARCHIVED'
                : statusFilter === 'ACTIVE' && debtFilter === pill.debt;
            return (
              <button
                key={pill.key}
                type="button"
                onClick={() => {
                  setStatusFilter(pill.status);
                  setDebtFilter(pill.debt);
                  setPage(1);
                }}
                className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                  active
                    ? 'bg-primary text-white shadow-xs'
                    : 'bg-secondary/70 text-muted-foreground hover:text-foreground'
                }`}
              >
                {pill.label}
              </button>
            );
          })}
        </div>
      </Card>

      {/* Desktop Table & Mobile Cards */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3, 4].map((i) => (
            <Skeleton key={i} className="h-16 rounded-xl" />
          ))}
        </div>
      ) : customers.length === 0 ? (
        <EmptyState
          icon={Users}
          title={t('customers.emptyTitle')}
          description={t('customers.emptyDesc')}
          action={
            <Button
              size="sm"
              onClick={() => {
                setEditingCustomer(null);
                setFormOpen(true);
              }}
            >
              <Plus className="h-4 w-4" />
              {t('actions.addCustomer')}
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-secondary/50 text-xs font-semibold uppercase tracking-wider text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">Customer</th>
                  <th className="px-4 py-3">Phone</th>
                  <th className="px-4 py-3 text-right">Total Debt</th>
                  <th className="px-4 py-3 text-right">Total Paid</th>
                  <th className="px-4 py-3 text-right">Outstanding</th>
                  <th className="px-4 py-3">Last Transaction</th>
                  <th className="px-4 py-3">Status</th>
                  <th className="px-4 py-3 text-right">Actions</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {customers.map((c) => (
                  <tr key={c.id} className="hover:bg-accent/40 transition-colors">
                    <td className="px-4 py-3">
                      <Link
                        to={`/customers/${c.id}`}
                        className="font-semibold text-foreground hover:text-primary"
                      >
                        {c.fullName}
                      </Link>
                      <p className="text-xs font-mono text-muted-foreground">{c.customerCode}</p>
                    </td>
                    <td className="px-4 py-3 text-muted-foreground">{c.phone}</td>
                    <td className="px-4 py-3 text-right tabular-nums">
                      {formatMoney(c.totalDebtMinor, currency, minorDigits)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums text-emerald-600 dark:text-emerald-400">
                      {formatMoney(c.totalPaidMinor, currency, minorDigits)}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-bold text-foreground">
                      {formatMoney(c.outstandingBalanceMinor, currency, minorDigits)}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {c.lastTransactionAt ? new Date(c.lastTransactionAt).toLocaleDateString() : '—'}
                    </td>
                    <td className="px-4 py-3">
                      <div className="flex flex-wrap gap-1">
                        <StatusBadge status={c.status} />
                        {c.hasOverdue && <StatusBadge status="OVERDUE" />}
                      </div>
                    </td>
                    <td className="px-4 py-3 text-right">
                      <div className="inline-flex items-center gap-1">
                        <Button variant="ghost" size="icon" asChild title="View profile">
                          <Link to={`/customers/${c.id}`}>
                            <Eye className="h-4 w-4" />
                          </Link>
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          title="Edit customer"
                          onClick={() => {
                            setEditingCustomer(c);
                            setFormOpen(true);
                          }}
                        >
                          <Edit className="h-4 w-4" />
                        </Button>
                        {canManageStatus &&
                          (c.status === 'ACTIVE' ? (
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Archive customer"
                              onClick={() => setConfirmTarget({ customer: c, action: 'archive' })}
                            >
                              <Archive className="h-4 w-4 text-amber-600" />
                            </Button>
                          ) : (
                            <Button
                              variant="ghost"
                              size="icon"
                              title="Restore customer"
                              onClick={() => setConfirmTarget({ customer: c, action: 'restore' })}
                            >
                              <RotateCcw className="h-4 w-4 text-primary" />
                            </Button>
                          ))}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Card List */}
          <div className="md:hidden divide-y divide-border">
            {customers.map((c) => {
              const initials = c.fullName
                .split(' ')
                .map((p) => p[0])
                .join('')
                .slice(0, 2)
                .toUpperCase();
              return (
                <div key={c.id} className="p-3.5 space-y-2.5">
                  <div className="flex items-center justify-between gap-2.5">
                    <Link
                      to={`/customers/${c.id}`}
                      className="flex items-center gap-2.5 min-w-0 flex-1"
                    >
                      <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-xs font-bold text-primary">
                        {initials}
                      </div>
                      <div className="min-w-0">
                        <p className="font-semibold text-sm text-foreground truncate">{c.fullName}</p>
                        <p className="text-[11px] text-muted-foreground truncate">{c.phone}</p>
                      </div>
                    </Link>
                    <div className="text-right shrink-0">
                      <p className="text-sm font-bold tabular-nums text-foreground">
                        {formatMoney(c.outstandingBalanceMinor, currency, minorDigits)}
                      </p>
                      <div className="flex justify-end gap-1 mt-0.5">
                        {c.hasOverdue ? (
                          <StatusBadge status="OVERDUE" />
                        ) : c.status === 'ARCHIVED' ? (
                          <StatusBadge status="ARCHIVED" />
                        ) : (
                          <span className="text-[10px] text-muted-foreground">Haraa</span>
                        )}
                      </div>
                    </div>
                  </div>

                  <div className="grid grid-cols-3 gap-1.5 rounded-xl bg-secondary/50 px-2.5 py-2 text-[11px]">
                    <div>
                      <span className="text-muted-foreground block">Deyn</span>
                      <span className="tabular-nums font-semibold text-foreground">
                        {formatMoney(c.totalDebtMinor, currency, minorDigits)}
                      </span>
                    </div>
                    <div>
                      <span className="text-muted-foreground block">Bixiyay</span>
                      <span className="tabular-nums font-semibold text-emerald-600 dark:text-emerald-400">
                        {formatMoney(c.totalPaidMinor, currency, minorDigits)}
                      </span>
                    </div>
                    <div className="text-right">
                      <span className="text-muted-foreground block">Code</span>
                      <span className="font-mono text-muted-foreground">{c.customerCode}</span>
                    </div>
                  </div>

                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-1">
                      <Button
                        variant="ghost"
                        size="sm"
                        className="h-8 px-2 text-xs text-muted-foreground"
                        onClick={() => {
                          setEditingCustomer(c);
                          setFormOpen(true);
                        }}
                      >
                        <Edit className="h-3.5 w-3.5" />
                        Edit
                      </Button>
                      {canManageStatus &&
                        (c.status === 'ACTIVE' ? (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 px-2 text-xs text-amber-600"
                            onClick={() => setConfirmTarget({ customer: c, action: 'archive' })}
                          >
                            <Archive className="h-3.5 w-3.5" />
                            Archive
                          </Button>
                        ) : (
                          <Button
                            variant="ghost"
                            size="sm"
                            className="h-8 px-2 text-xs text-primary"
                            onClick={() => setConfirmTarget({ customer: c, action: 'restore' })}
                          >
                            <RotateCcw className="h-3.5 w-3.5" />
                            Restore
                          </Button>
                        ))}
                    </div>
                    <Button variant="outline" size="sm" className="h-8 text-xs" asChild>
                      <Link to={`/customers/${c.id}`}>
                        <Eye className="h-3.5 w-3.5" />
                        Profile
                      </Link>
                    </Button>
                  </div>
                </div>
              );
            })}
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

      <CustomerFormDialog
        open={formOpen}
        onOpenChange={setFormOpen}
        customer={editingCustomer}
      />

      <ConfirmDialog
        open={Boolean(confirmTarget)}
        onOpenChange={(v) => !v && setConfirmTarget(null)}
        title={confirmTarget?.action === 'archive' ? 'Archive Customer?' : 'Restore Customer?'}
        description={
          confirmTarget?.action === 'archive'
            ? `Archiving ${confirmTarget?.customer.fullName} preserves all financial records while hiding them from active lists.`
            : `Restore ${confirmTarget?.customer.fullName} back to active customers.`
        }
        confirmLabel={confirmTarget?.action === 'archive' ? 'Archive' : 'Restore'}
        loading={archiving || restoring}
        onConfirm={handleConfirmStatus}
      />
    </div>
  );
}
