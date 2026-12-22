import { useEffect, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { useTranslation } from 'react-i18next';
import { Edit, Plus, Receipt, Search, Trash2 } from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import { Skeleton } from '@/components/ui/skeleton';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { EmptyState } from '@/components/shared/StatusBadge';
import { PageHeader } from '@/components/shared/PageHeader';
import { ConfirmDialog } from '@/components/shared/ConfirmDialog';
import {
  useCreateExpenseMutation,
  useDeleteExpenseMutation,
  useGetExpensesQuery,
  useGetMeQuery,
  useUpdateExpenseMutation,
} from '@/services/api';
import { formatMoney, minorToInputString, parseMoneyInputToMinor } from '@/utils/money';

const EXPENSE_CATEGORIES = [
  { key: 'RENT', so: 'Kiro', en: 'Rent' },
  { key: 'UTILITIES', so: 'Koronto & Biyo', en: 'Utilities' },
  { key: 'SALARY', so: 'Mushahar', en: 'Salary' },
  { key: 'STOCK_PURCHASE', so: 'Alaab Soo-iibsi', en: 'Stock' },
  { key: 'TRANSPORT', so: 'Gaadiid / Xammaal', en: 'Transport' },
  { key: 'MAINTENANCE', so: 'Deyactir', en: 'Maintenance' },
  { key: 'OTHER', so: 'Kale', en: 'Other' },
] as const;

export function ExpensesPage() {
  const { t, i18n } = useTranslation();
  const [searchParams, setSearchParams] = useSearchParams();
  const isSo = i18n.language === 'so';

  const { data: meRes } = useGetMeQuery();
  const user = meRes?.data.user;
  const currency = meRes?.data.business?.currency ?? 'USD';
  const minorDigits = meRes?.data.business?.minorUnitDigits ?? 2;
  const canManage = user?.role === 'OWNER' || user?.role === 'MANAGER';

  const [categoryFilter, setCategoryFilter] = useState('ALL');
  const [search, setSearch] = useState('');

  const { data: res, isLoading } = useGetExpensesQuery({
    category: categoryFilter !== 'ALL' ? categoryFilter : undefined,
    search: search.trim() || undefined,
  });

  const [createExpense, { isLoading: creating }] = useCreateExpenseMutation();
  const [updateExpense, { isLoading: updating }] = useUpdateExpenseMutation();
  const [deleteExpense, { isLoading: deleting }] = useDeleteExpenseMutation();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);

  const [form, setForm] = useState({
    category: 'RENT',
    amountInput: '',
    method: 'CASH',
    description: '',
    expenseDate: new Date().toISOString().slice(0, 10),
    notes: '',
  });

  useEffect(() => {
    if (searchParams.get('new') === '1') {
      setEditing(null);
      setForm({
        category: 'RENT',
        amountInput: '',
        method: 'CASH',
        description: '',
        expenseDate: new Date().toISOString().slice(0, 10),
        notes: '',
      });
      setModalOpen(true);
      setSearchParams({}, { replace: true });
    }
  }, [searchParams, setSearchParams]);

  const items = res?.data.items ?? [];
  const summary = res?.data.summary ?? {
    todayMinor: 0,
    thisMonthMinor: 0,
    periodTotalMinor: 0,
    count: 0,
  };

  const getCategoryLabel = (key: string) => {
    const found = EXPENSE_CATEGORIES.find((c) => c.key === key);
    if (!found) return key;
    return isSo ? found.so : found.en;
  };

  const openCreate = () => {
    setEditing(null);
    setForm({
      category: 'RENT',
      amountInput: '',
      method: 'CASH',
      description: '',
      expenseDate: new Date().toISOString().slice(0, 10),
      notes: '',
    });
    setModalOpen(true);
  };

  const openEdit = (exp: any) => {
    setEditing(exp);
    setForm({
      category: exp.category,
      amountInput: minorToInputString(exp.amountMinor, minorDigits),
      method: exp.method,
      description: exp.description,
      expenseDate: new Date(exp.expenseDate).toISOString().slice(0, 10),
      notes: exp.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const amountMinor = parseMoneyInputToMinor(form.amountInput, minorDigits) ?? 0;
    if (amountMinor <= 0) {
      toast.error(isSo ? 'Geli lacag ka weyn 0.' : 'Enter a valid amount greater than 0.');
      return;
    }
    if (form.description.trim().length < 2) {
      toast.error(isSo ? 'Geli sharraxaad kooban.' : 'Enter a short description.');
      return;
    }

    try {
      const payload = {
        category: form.category,
        amountMinor,
        method: form.method,
        description: form.description.trim(),
        expenseDate: form.expenseDate,
        notes: form.notes.trim(),
      };
      if (editing) {
        await updateExpense({ id: editing.id, body: payload }).unwrap();
        toast.success(isSo ? 'Kharashka waa la cusboonaysiiyay.' : 'Expense updated.');
      } else {
        await createExpense(payload).unwrap();
        toast.success(isSo ? 'Kharashka waa la diiwaangeliyay.' : 'Expense recorded.');
      }
      setModalOpen(false);
    } catch (err: any) {
      toast.error(err?.data?.error?.message || 'Failed to save expense.');
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('nav.expenses')}
        subtitle={
          isSo
            ? 'Diiwaangeli kharashyada tukaanka (kiro, koronto, mushahar, xammaal, alaab).'
            : 'Track daily shop expenses including rent, utilities, salaries, and stock.'
        }
        actions={
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            {isSo ? 'Ku dar Kharash' : 'Add Expense'}
          </Button>
        }
      />

      {/* 3 KPI Summary Cards in 1 Row */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        <Card className="p-2.5 sm:p-4 border-t-[3px] border-t-amber-500">
          <p className="text-[10px] sm:text-xs font-semibold text-muted-foreground truncate">
            {isSo ? 'Maanta' : 'Today'}
          </p>
          <p className="mt-1 font-heading text-sm sm:text-2xl font-bold tabular-nums text-foreground truncate">
            {formatMoney(summary.todayMinor, currency, minorDigits)}
          </p>
        </Card>
        <Card className="p-2.5 sm:p-4 border-t-[3px] border-t-red-500">
          <p className="text-[10px] sm:text-xs font-semibold text-muted-foreground truncate">
            {isSo ? 'Bishan' : 'This Month'}
          </p>
          <p className="mt-1 font-heading text-sm sm:text-2xl font-bold tabular-nums text-destructive truncate">
            {formatMoney(summary.thisMonthMinor, currency, minorDigits)}
          </p>
        </Card>
        <Card className="p-2.5 sm:p-4 border-t-[3px] border-t-blue-500">
          <p className="text-[10px] sm:text-xs font-semibold text-muted-foreground truncate">
            {isSo ? 'Wadarta' : 'Filtered Total'}
          </p>
          <p className="mt-1 font-heading text-sm sm:text-2xl font-bold tabular-nums text-foreground truncate">
            {formatMoney(summary.periodTotalMinor, currency, minorDigits)}
          </p>
        </Card>
      </div>

      {/* Compact Search & Category Filter Pills */}
      <Card className="p-2.5 sm:p-4 space-y-2.5">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9 h-9 text-sm"
            placeholder={isSo ? 'Raadi sharraxaad ama tirsiga kharashka...' : 'Search expense...'}
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex items-center gap-1.5 overflow-x-auto pb-0.5">
          <button
            type="button"
            onClick={() => setCategoryFilter('ALL')}
            className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
              categoryFilter === 'ALL'
                ? 'bg-primary text-white'
                : 'bg-secondary/70 text-muted-foreground hover:text-foreground'
            }`}
          >
            {isSo ? 'Dhammaan' : 'All'}
          </button>
          {EXPENSE_CATEGORIES.map((c) => (
            <button
              key={c.key}
              type="button"
              onClick={() => setCategoryFilter(c.key)}
              className={`shrink-0 rounded-full px-3 py-1 text-xs font-semibold transition-colors ${
                categoryFilter === c.key
                  ? 'bg-primary text-white'
                  : 'bg-secondary/70 text-muted-foreground hover:text-foreground'
              }`}
            >
              {isSo ? c.so : c.en}
            </button>
          ))}
        </div>
      </Card>

      {/* List */}
      {isLoading ? (
        <div className="space-y-2.5">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20 rounded-2xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Receipt}
          title={isSo ? 'Weli kharash laguma diiwaangelin' : 'No expenses recorded yet'}
          description={
            isSo
              ? 'Diiwaangeli kharashyada tukaanka sida kiro, koronto, mushahar ama xammaal.'
              : 'Record daily business expenses to monitor your net cash flow.'
          }
          action={
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              {isSo ? 'Ku dar Kharash' : 'Add Expense'}
            </Button>
          }
        />
      ) : (
        <Card className="overflow-hidden">
          {/* Desktop Table */}
          <div className="hidden md:block overflow-x-auto">
            <table className="w-full text-left text-sm">
              <thead className="border-b border-border bg-secondary/50 text-xs uppercase text-muted-foreground">
                <tr>
                  <th className="px-4 py-3">{t('profile.date')}</th>
                  <th className="px-4 py-3">{isSo ? 'Qaybta' : 'Category'}</th>
                  <th className="px-4 py-3">{t('profile.description')}</th>
                  <th className="px-4 py-3">{t('profile.method')}</th>
                  <th className="px-4 py-3">{isSo ? 'Qoray' : 'Recorded By'}</th>
                  <th className="px-4 py-3 text-right">{t('profile.amount')}</th>
                  {canManage && <th className="px-4 py-3 text-right">{t('customers.actions')}</th>}
                </tr>
              </thead>
              <tbody className="divide-y divide-border">
                {items.map((exp: any) => (
                  <tr key={exp.id} className="hover:bg-accent/40">
                    <td className="px-4 py-3 text-xs tabular-nums text-muted-foreground whitespace-nowrap">
                      {new Date(exp.expenseDate).toLocaleDateString()}
                    </td>
                    <td className="px-4 py-3">
                      <span className="rounded-md bg-secondary px-2 py-0.5 text-xs font-semibold text-foreground">
                        {getCategoryLabel(exp.category)}
                      </span>
                    </td>
                    <td className="px-4 py-3">
                      <p className="font-medium text-foreground">{exp.description}</p>
                      <p className="text-[11px] font-mono text-muted-foreground">{exp.expenseCode}</p>
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {exp.method.replace('_', ' ')}
                    </td>
                    <td className="px-4 py-3 text-xs text-muted-foreground">
                      {exp.recordedByName || '—'}
                    </td>
                    <td className="px-4 py-3 text-right tabular-nums font-bold text-destructive whitespace-nowrap">
                      -{formatMoney(exp.amountMinor, currency, minorDigits)}
                    </td>
                    {canManage && (
                      <td className="px-4 py-3 text-right whitespace-nowrap">
                        <Button variant="ghost" size="icon" onClick={() => openEdit(exp)}>
                          <Edit className="h-4 w-4" />
                        </Button>
                        <Button
                          variant="ghost"
                          size="icon"
                          className="text-destructive"
                          onClick={() => setDeleteTarget(exp)}
                        >
                          <Trash2 className="h-4 w-4" />
                        </Button>
                      </td>
                    )}
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* Mobile Cards */}
          <div className="md:hidden divide-y divide-border">
            {items.map((exp: any) => (
              <div key={exp.id} className="p-3.5 space-y-2">
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-1.5 flex-wrap">
                      <span className="rounded-md bg-secondary px-2 py-0.5 text-[11px] font-bold text-foreground">
                        {getCategoryLabel(exp.category)}
                      </span>
                      <span className="text-[11px] text-muted-foreground">
                        {new Date(exp.expenseDate).toLocaleDateString()}
                      </span>
                    </div>
                    <p className="mt-1 font-semibold text-sm text-foreground">{exp.description}</p>
                  </div>
                  <span className="font-bold tabular-nums text-sm text-destructive shrink-0">
                    -{formatMoney(exp.amountMinor, currency, minorDigits)}
                  </span>
                </div>
                <div className="flex items-center justify-between text-[11px] text-muted-foreground">
                  <span>
                    {exp.method.replace('_', ' ')}
                    {exp.recordedByName ? ` • ${exp.recordedByName}` : ''}
                  </span>
                  {canManage && (
                    <div className="flex items-center gap-1">
                      <button
                        type="button"
                        onClick={() => openEdit(exp)}
                        className="p-1 hover:text-foreground"
                        aria-label="Edit"
                      >
                        <Edit className="h-3.5 w-3.5" />
                      </button>
                      <button
                        type="button"
                        onClick={() => setDeleteTarget(exp)}
                        className="p-1 text-destructive"
                        aria-label="Delete"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  )}
                </div>
              </div>
            ))}
          </div>
        </Card>
      )}

      {/* Add / Edit Expense Modal */}
      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-md max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>
              {editing
                ? isSo
                  ? 'Wax ka beddel Kharashka'
                  : 'Edit Expense'
                : isSo
                ? 'Ku dar Kharash Cusub'
                : 'Record Expense'}
            </DialogTitle>
            <DialogDescription>
              {isSo
                ? 'Diiwaangeli lacagta ka baxday tukaanka.'
                : 'Enter the expense category, amount, and description.'}
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleSave} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label>{isSo ? 'Qaybta Kharashka *' : 'Category *'}</Label>
              <div className="flex flex-wrap gap-1.5">
                {EXPENSE_CATEGORIES.map((c) => (
                  <button
                    key={c.key}
                    type="button"
                    onClick={() => setForm({ ...form, category: c.key })}
                    className={`rounded-lg px-2.5 py-1.5 text-xs font-semibold border transition-colors ${
                      form.category === c.key
                        ? 'border-primary bg-primary text-white'
                        : 'border-border bg-secondary/50 text-foreground hover:bg-accent'
                    }`}
                  >
                    {isSo ? c.so : c.en}
                  </button>
                ))}
              </div>
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>
                  {isSo ? `Lacagta (${currency}) *` : `Amount (${currency}) *`}
                </Label>
                <Input
                  inputMode="decimal"
                  placeholder="0.00"
                  value={form.amountInput}
                  onChange={(e) => setForm({ ...form, amountInput: e.target.value })}
                  className="tabular-nums font-bold"
                  required
                />
              </div>
              <div className="space-y-1">
                <Label>{isSo ? 'Habka Bixinta' : 'Method'}</Label>
                <select
                  value={form.method}
                  onChange={(e) => setForm({ ...form, method: e.target.value })}
                  className="flex h-10 w-full rounded-lg border border-input bg-background px-2.5 text-sm"
                >
                  <option value="CASH">Cash (Caddaan)</option>
                  <option value="EVC_PLUS">EVC Plus</option>
                  <option value="ZAAD">Zaad</option>
                  <option value="SAHAL">Sahal</option>
                  <option value="BANK_TRANSFER">Bank Transfer</option>
                  <option value="OTHER">Other</option>
                </select>
              </div>
            </div>

            <div className="space-y-1">
              <Label>{isSo ? 'Sharraxaad *' : 'Description *'}</Label>
              <Input
                placeholder={isSo ? 'tusaale: Kirada bisha / Xammaalka alaabta' : 'e.g. Monthly shop rent'}
                value={form.description}
                onChange={(e) => setForm({ ...form, description: e.target.value })}
                required
              />
            </div>

            <div className="space-y-1">
              <Label>{t('profile.date')}</Label>
              <Input
                type="date"
                value={form.expenseDate}
                onChange={(e) => setForm({ ...form, expenseDate: e.target.value })}
              />
            </div>

            <div className="space-y-1">
              <Label>{isSo ? 'Faallo (Optional)' : 'Notes (Optional)'}</Label>
              <Textarea
                rows={2}
                value={form.notes}
                onChange={(e) => setForm({ ...form, notes: e.target.value })}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                {t('actions.cancel')}
              </Button>
              <Button type="submit" disabled={creating || updating}>
                {creating || updating ? '...' : t('actions.save')}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title={isSo ? `Tirtir "${deleteTarget?.description}"?` : `Delete "${deleteTarget?.description}"?`}
        description={isSo ? 'Kharashkan si joogto ah ayaa loo tirtirayaa.' : 'This expense will be permanently deleted.'}
        confirmLabel={isSo ? 'Tirtir' : 'Delete'}
        destructive
        loading={deleting}
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            await deleteExpense(deleteTarget.id).unwrap();
            toast.success(isSo ? 'Waa la tirtiray.' : 'Deleted.');
            setDeleteTarget(null);
          } catch (err: any) {
            toast.error(err?.data?.error?.message || 'Delete failed.');
          }
        }}
      />
    </div>
  );
}
