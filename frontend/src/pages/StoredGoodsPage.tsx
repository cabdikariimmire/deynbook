import { useMemo, useState } from 'react';
import { Link } from 'react-router-dom';
import {
  Archive,
  CheckCircle2,
  ChevronDown,
  ChevronUp,
  History,
  MinusCircle,
  PackageCheck,
  Plus,
  Search,
  Trash2,
} from 'lucide-react';
import { toast } from 'sonner';
import { Button } from '@/components/ui/button';
import { Card } from '@/components/ui/card';
import { Input } from '@/components/ui/input';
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
  SmartCustomerPicker,
  type SmartCustomerSelection,
} from '@/components/shared/SmartCustomerPicker';
import {
  useCreateStoredGoodsMutation,
  useDeleteStoredGoodMutation,
  useGetCustomersQuery,
  useGetMeQuery,
  useGetProductsQuery,
  useGetStoredGoodsQuery,
  useWithdrawStoredGoodMutation,
} from '@/services/api';

interface DepositItemRow {
  key: string;
  productId: string; // '' | '__NEW__' | product id
  customName: string;
  baseUnit: string;
  usePack: boolean;
  packLabel: string;
  packCount: string;
  unitsPerPack: string;
  directQty: string;
  notes: string;
}

function makeEmptyDepositRow(): DepositItemRow {
  return {
    key: crypto.randomUUID(),
    productId: '',
    customName: '',
    baseUnit: 'kg',
    usePack: false,
    packLabel: 'Jawaan',
    packCount: '1',
    unitsPerPack: '50',
    directQty: '',
    notes: '',
  };
}

export function StoredGoodsPage() {
  const { data: meRes } = useGetMeQuery();
  const user = meRes?.data.user;
  const canDelete = user?.role === 'OWNER' || user?.role === 'MANAGER';

  const [statusFilter, setStatusFilter] = useState<'ALL' | 'ACTIVE' | 'COMPLETED'>('ALL');
  const [search, setSearch] = useState('');
  const [expandedId, setExpandedId] = useState<string | null>(null);

  const { data: res, isLoading } = useGetStoredGoodsQuery({
    status: statusFilter,
    search: search.trim() || undefined,
  });
  const { data: customersRes } = useGetCustomersQuery({ status: 'ACTIVE', limit: 200 });
  const { data: productsRes } = useGetProductsQuery();

  const [createStoredGoods, { isLoading: creating }] = useCreateStoredGoodsMutation();
  const [withdrawStoredGood, { isLoading: withdrawing }] = useWithdrawStoredGoodMutation();
  const [deleteStoredGood, { isLoading: deleting }] = useDeleteStoredGoodMutation();

  const [depositOpen, setDepositOpen] = useState(false);
  const [customerSel, setCustomerSel] = useState<SmartCustomerSelection | null>(null);
  const [depositedAt, setDepositedAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [rows, setRows] = useState<DepositItemRow[]>(() => [makeEmptyDepositRow()]);

  const [withdrawTarget, setWithdrawTarget] = useState<any>(null);
  const [withdrawQty, setWithdrawQty] = useState('');
  const [withdrawNote, setWithdrawNote] = useState('');
  const [deleteTarget, setDeleteTarget] = useState<any>(null);

  const items = res?.data.items ?? [];
  const summary = res?.data.summary ?? { activeCount: 0, completedCount: 0, totalCount: 0 };
  const customers = useMemo(() => customersRes?.data ?? [], [customersRes]);
  const products = useMemo(() => productsRes?.data ?? [], [productsRes]);

  const productMap = useMemo(() => {
    const m = new Map<string, any>();
    for (const p of products) m.set(p.id, p);
    return m;
  }, [products]);

  const openDepositModal = () => {
    setCustomerSel(null);
    setDepositedAt(new Date().toISOString().slice(0, 10));
    setRows([makeEmptyDepositRow()]);
    setDepositOpen(true);
  };

  const updateRow = (key: string, patch: Partial<DepositItemRow>) => {
    setRows((prev) => prev.map((r) => (r.key === key ? { ...r, ...patch } : r)));
  };

  const handleDepositSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!customerSel) {
      toast.error('Dooro macmiil ama qor magaca macmiil cusub.');
      return;
    }
    if (customerSel.mode === 'new') {
      if ((customerSel.newCustomer?.fullName.trim().length ?? 0) < 2) {
        toast.error('Geli magaca macmiilka cusub.');
        return;
      }
      if ((customerSel.newCustomer?.phone.trim().length ?? 0) < 6) {
        toast.error('Geli lambarka taleefanka.');
        return;
      }
    }

    const preparedItems: any[] = [];
    for (const r of rows) {
      const prod = r.productId && r.productId !== '__NEW__' ? productMap.get(r.productId) : null;
      const productName = r.productId === '__NEW__' ? r.customName.trim() : prod?.name || '';
      const baseUnit = r.baseUnit.trim() || prod?.unit || 'kg';

      let totalQuantity = 0;
      let packLabel = '';
      let packCount = 0;
      let unitsPerPack = 0;

      if (r.usePack) {
        packCount = Number(r.packCount) || 0;
        unitsPerPack = Number(r.unitsPerPack) || 0;
        totalQuantity = packCount * unitsPerPack;
        packLabel = r.packLabel.trim() || 'Jawaan';
      } else {
        totalQuantity = Number(r.directQty) || 0;
      }

      if (!productName || totalQuantity <= 0) continue;

      preparedItems.push({
        productId: prod ? prod.id : null,
        productName,
        baseUnit,
        packLabel,
        packCount,
        unitsPerPack,
        totalQuantity,
        notes: r.notes.trim(),
      });
    }

    if (preparedItems.length === 0) {
      toast.error('Geli ugu yaraan hal alaab iyo tiradeeda.');
      return;
    }

    try {
      const payload: Record<string, unknown> = {
        depositedAt,
        items: preparedItems,
      };
      if (customerSel.mode === 'existing') {
        payload.customerId = customerSel.customerId;
      } else {
        payload.newCustomer = customerSel.newCustomer;
      }

      await createStoredGoods(payload).unwrap();
      toast.success('Alaabta dhigashada waa la diiwaangeliyay.');
      setDepositOpen(false);
    } catch (err: any) {
      toast.error(err?.data?.error?.message || 'Kaydinta way fashilantay.');
    }
  };

  const handleWithdrawSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!withdrawTarget) return;
    const qty = Number(withdrawQty);
    if (!qty || qty <= 0) {
      toast.error('Geli tiro ka weyn 0.');
      return;
    }
    if (qty > withdrawTarget.remainingQuantity) {
      toast.error(
        `Ma ka jari kartid wax ka badan ${withdrawTarget.remainingQuantity} ${withdrawTarget.baseUnit}.`
      );
      return;
    }

    try {
      const updated = await withdrawStoredGood({
        id: withdrawTarget.id,
        quantity: qty,
        note: withdrawNote.trim(),
      }).unwrap();
      if (updated.data.status === 'COMPLETED') {
        toast.success(`${withdrawTarget.productName} — Wuu Dhammaaday (0 ${withdrawTarget.baseUnit})!`);
      } else {
        toast.success(
          `Waxaa laga jaray ${qty} ${withdrawTarget.baseUnit}. Haraa: ${updated.data.remainingQuantity} ${withdrawTarget.baseUnit}.`
        );
      }
      setWithdrawTarget(null);
      setWithdrawQty('');
      setWithdrawNote('');
    } catch (err: any) {
      toast.error(err?.data?.error?.message || 'Ka jaridda way fashilantay.');
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title="Dhigasho (Alaabta Macmiilka)"
        subtitle="Alaabta macaamiishu iibsadeen ee dukaanka u taalla — maalin kasta inta ay qaataan ka jar."
        actions={
          <Button size="sm" onClick={openDepositModal}>
            <Plus className="h-4 w-4" />
            Dhig Alaab Cusub
          </Button>
        }
      />

      {/* 3-Card Summary Row */}
      <div className="grid grid-cols-3 gap-2 sm:gap-4">
        <Card className="p-2.5 sm:p-4 border-t-[3px] border-t-emerald-500">
          <p className="text-[10px] sm:text-xs font-semibold text-muted-foreground truncate">
            Alaab Taalla
          </p>
          <p className="mt-1 font-heading text-lg sm:text-2xl font-bold tabular-nums text-emerald-600 dark:text-emerald-400">
            {summary.activeCount}
          </p>
        </Card>
        <Card className="p-2.5 sm:p-4 border-t-[3px] border-t-slate-400">
          <p className="text-[10px] sm:text-xs font-semibold text-muted-foreground truncate">
            Dhammaaday
          </p>
          <p className="mt-1 font-heading text-lg sm:text-2xl font-bold tabular-nums text-foreground">
            {summary.completedCount}
          </p>
        </Card>
        <Card className="p-2.5 sm:p-4 border-t-[3px] border-t-blue-500">
          <p className="text-[10px] sm:text-xs font-semibold text-muted-foreground truncate">
            Wadarta
          </p>
          <p className="mt-1 font-heading text-lg sm:text-2xl font-bold tabular-nums text-foreground">
            {summary.totalCount}
          </p>
        </Card>
      </div>

      {/* Search & Status Tabs */}
      <Card className="p-3 sm:p-4 space-y-2.5">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Raadi magaca macmiilka, taleefanka, ama alaabta..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <div className="flex gap-1.5">
          {(
            [
              ['ALL', 'Dhammaan'],
              ['ACTIVE', 'Taalla (Active)'],
              ['COMPLETED', 'Dhammaaday'],
            ] as const
          ).map(([val, label]) => (
            <button
              key={val}
              type="button"
              onClick={() => setStatusFilter(val)}
              className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-colors ${
                statusFilter === val
                  ? 'bg-primary text-white shadow-xs'
                  : 'bg-secondary/70 text-muted-foreground hover:text-foreground'
              }`}
            >
              {label}
            </button>
          ))}
        </div>
      </Card>

      {/* List */}
      {isLoading ? (
        <div className="space-y-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-28 rounded-2xl" />
          ))}
        </div>
      ) : items.length === 0 ? (
        <EmptyState
          icon={Archive}
          title="Alaab dhigasho ah lama helin"
          description="Marka macmiil iibsado jawaan bariis ah (50kg) ama kartoon baasto ah (20 bac) oo uu dukaanka dhigto, halkan ka diiwaangeli."
          action={
            <Button size="sm" onClick={openDepositModal}>
              <Plus className="h-4 w-4" />
              Dhig Alaab Cusub
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
          {items.map((item: any) => {
            const pct =
              item.totalQuantity > 0
                ? Math.min(100, Math.round((item.remainingQuantity / item.totalQuantity) * 100))
                : 0;
            const isCompleted = item.status === 'COMPLETED';
            const isExpanded = expandedId === item.id;

            return (
              <Card
                key={item.id}
                className={`p-4 space-y-3 transition-colors ${
                  isCompleted ? 'opacity-80 bg-secondary/20' : 'hover:border-primary/40'
                }`}
              >
                <div className="flex items-start justify-between gap-2">
                  <div className="min-w-0">
                    <div className="flex items-center gap-2 flex-wrap">
                      <span className="font-heading font-bold text-base text-foreground">
                        {item.productName}
                      </span>
                      {item.packLabel && item.packCount > 0 && item.unitsPerPack > 0 && (
                        <span className="rounded-md bg-blue-50 dark:bg-blue-950/50 px-2 py-0.5 text-[11px] font-semibold text-blue-700 dark:text-blue-300">
                          {item.packCount} {item.packLabel} ({item.totalQuantity} {item.baseUnit})
                        </span>
                      )}
                    </div>
                    <Link
                      to={`/customers/${item.customerId}`}
                      className="text-xs font-medium text-primary hover:underline block mt-0.5 truncate"
                    >
                      {item.customerName} • {item.customerPhone}
                    </Link>
                  </div>

                  {isCompleted ? (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-slate-200 dark:bg-slate-800 px-2.5 py-1 text-[11px] font-bold text-slate-700 dark:text-slate-300">
                      <CheckCircle2 className="h-3.5 w-3.5" />
                      Wuu Dhammaaday
                    </span>
                  ) : (
                    <span className="inline-flex shrink-0 items-center gap-1 rounded-full bg-emerald-100 dark:bg-emerald-950/60 px-2.5 py-1 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                      <PackageCheck className="h-3.5 w-3.5" />
                      Taalla
                    </span>
                  )}
                </div>

                {/* Quantity Progress */}
                <div className="space-y-1.5">
                  <div className="flex items-baseline justify-between text-xs">
                    <span className="text-muted-foreground">
                      La qaatay:{' '}
                      <strong className="text-foreground tabular-nums">
                        {item.takenQuantity} {item.baseUnit}
                      </strong>
                    </span>
                    <span className="font-bold tabular-nums text-sm text-foreground">
                      {item.remainingQuantity} / {item.totalQuantity} {item.baseUnit}{' '}
                      <span className="text-[11px] font-normal text-muted-foreground">hartay</span>
                    </span>
                  </div>
                  <div className="h-2 w-full rounded-full bg-secondary overflow-hidden">
                    <div
                      className={`h-full rounded-full transition-all ${
                        isCompleted ? 'bg-slate-400' : 'bg-emerald-500'
                      }`}
                      style={{ width: `${pct}%` }}
                    />
                  </div>
                </div>

                {/* Actions */}
                <div className="flex items-center justify-between gap-2 pt-1">
                  <button
                    type="button"
                    onClick={() => setExpandedId(isExpanded ? null : item.id)}
                    className="inline-flex items-center gap-1 text-xs font-medium text-muted-foreground hover:text-foreground"
                  >
                    <History className="h-3.5 w-3.5" />
                    Taariikhda ({item.withdrawals?.length ?? 0})
                    {isExpanded ? <ChevronUp className="h-3.5 w-3.5" /> : <ChevronDown className="h-3.5 w-3.5" />}
                  </button>

                  <div className="flex items-center gap-1.5">
                    {!isCompleted && (
                      <Button
                        size="sm"
                        className="h-8 text-xs"
                        onClick={() => {
                          setWithdrawTarget(item);
                          setWithdrawQty('');
                          setWithdrawNote('');
                        }}
                      >
                        <MinusCircle className="h-3.5 w-3.5" />
                        Ka Jar / Qaadasho
                      </Button>
                    )}
                    {canDelete && (
                      <Button
                        variant="ghost"
                        size="icon"
                        className="h-8 w-8 text-destructive"
                        onClick={() => setDeleteTarget(item)}
                        aria-label="Delete"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </Button>
                    )}
                  </div>
                </div>

                {/* Withdrawal History */}
                {isExpanded && (
                  <div className="border-t border-border pt-2.5 space-y-1.5">
                    <p className="text-[11px] font-semibold text-muted-foreground">
                      La dhigay: {new Date(item.depositedAt).toLocaleDateString()}
                      {item.notes ? ` — ${item.notes}` : ''}
                    </p>
                    {(item.withdrawals ?? []).length === 0 ? (
                      <p className="text-xs text-muted-foreground italic">Weli waxba lagama qaadan.</p>
                    ) : (
                      <div className="space-y-1">
                        {item.withdrawals.map((w: any, idx: number) => (
                          <div
                            key={w.id || idx}
                            className="flex items-center justify-between rounded-lg bg-secondary/50 px-2.5 py-1.5 text-xs"
                          >
                            <span className="text-muted-foreground">
                              {new Date(w.takenAt).toLocaleDateString()}
                              {w.note ? ` • ${w.note}` : ''}
                            </span>
                            <span className="font-bold tabular-nums text-amber-600 dark:text-amber-400">
                              -{w.quantity} {item.baseUnit}
                            </span>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>
                )}
              </Card>
            );
          })}
        </div>
      )}

      {/* Deposit New Stored Goods Dialog */}
      <Dialog open={depositOpen} onOpenChange={setDepositOpen}>
        <DialogContent className="max-w-lg max-h-[92vh] overflow-y-auto">
          <DialogHeader>
            <DialogTitle>Dhig Alaab Cusub (Dhigasho)</DialogTitle>
            <DialogDescription>
              Diiwaangeli alaabta macmiilku iibsaday ee dukaanka u taalla (tusaale: 20kg Bariis ama 1 Kartoon Baasto = 20 Bac).
            </DialogDescription>
          </DialogHeader>

          <form onSubmit={handleDepositSubmit} className="space-y-4">
            <SmartCustomerPicker
              customers={customers}
              value={customerSel}
              onChange={setCustomerSel}
              showBalance={false}
            />

            <div className="space-y-1.5">
              <Label>Taariikhda Dhigashada</Label>
              <Input
                type="date"
                value={depositedAt}
                onChange={(e) => setDepositedAt(e.target.value)}
              />
            </div>

            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <Label>Alaabaha la dhiganayo *</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  onClick={() => setRows((prev) => [...prev, makeEmptyDepositRow()])}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Alaab kale
                </Button>
              </div>

              {rows.map((r, idx) => {
                const packTotal = (Number(r.packCount) || 0) * (Number(r.unitsPerPack) || 0);
                return (
                  <div
                    key={r.key}
                    className="rounded-xl border border-border bg-secondary/35 p-3 space-y-2.5"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-muted-foreground">
                        Alaabta #{idx + 1}
                      </span>
                      {rows.length > 1 && (
                        <button
                          type="button"
                          onClick={() => setRows((prev) => prev.filter((x) => x.key !== r.key))}
                          className="text-destructive"
                        >
                          <Trash2 className="h-3.5 w-3.5" />
                        </button>
                      )}
                    </div>

                    <select
                      value={r.productId}
                      onChange={(e) => {
                        const val = e.target.value;
                        const prod = val && val !== '__NEW__' ? productMap.get(val) : null;
                        updateRow(r.key, {
                          productId: val,
                          baseUnit: prod?.unit || r.baseUnit || 'kg',
                        });
                      }}
                      className="flex h-9 w-full rounded-lg border border-input bg-card px-2.5 text-sm text-foreground"
                    >
                      <option value="">Dooro alaab...</option>
                      {products.map((p: any) => (
                        <option key={p.id} value={p.id}>
                          {p.name} ({p.unit || 'kg'})
                        </option>
                      ))}
                      <option value="__NEW__">+ Alaab cusub (aan liiska ku jirin)</option>
                    </select>

                    {r.productId === '__NEW__' && (
                      <Input
                        placeholder="Magaca alaabta cusub (tusaale: Bariis / Baasto)"
                        value={r.customName}
                        onChange={(e) => updateRow(r.key, { customName: e.target.value })}
                        className="h-9 bg-card text-sm"
                      />
                    )}

                    {/* Direct vs Pack/Carton toggle */}
                    <div className="grid grid-cols-2 gap-1.5 rounded-lg bg-card p-1 border border-border">
                      <button
                        type="button"
                        onClick={() => updateRow(r.key, { usePack: false })}
                        className={`rounded-md py-1 text-xs font-semibold transition-colors ${
                          !r.usePack ? 'bg-primary text-white' : 'text-muted-foreground'
                        }`}
                      >
                        Tiro Toos ah (tusaale 20 kg)
                      </button>
                      <button
                        type="button"
                        onClick={() => updateRow(r.key, { usePack: true })}
                        className={`rounded-md py-1 text-xs font-semibold transition-colors ${
                          r.usePack ? 'bg-primary text-white' : 'text-muted-foreground'
                        }`}
                      >
                        Jawaan / Kartoon
                      </button>
                    </div>

                    {!r.usePack ? (
                      <div className="grid grid-cols-2 gap-2">
                        <Input
                          type="number"
                          step="any"
                          min="0.01"
                          inputMode="decimal"
                          placeholder="Tirada (tusaale 20)"
                          value={r.directQty}
                          onChange={(e) => updateRow(r.key, { directQty: e.target.value })}
                          className="h-9 bg-card tabular-nums text-sm"
                        />
                        <Input
                          placeholder="Halbeegga (kg, Bac, Litir)"
                          value={r.baseUnit}
                          onChange={(e) => updateRow(r.key, { baseUnit: e.target.value })}
                          className="h-9 bg-card text-sm"
                        />
                      </div>
                    ) : (
                      <div className="space-y-2">
                        <div className="grid grid-cols-2 gap-2">
                          <div className="space-y-1">
                            <Label className="text-[11px]">Tirada Baakadda</Label>
                            <Input
                              type="number"
                              min="1"
                              inputMode="numeric"
                              value={r.packCount}
                              onChange={(e) => updateRow(r.key, { packCount: e.target.value })}
                              className="h-9 bg-card tabular-nums text-sm"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-[11px]">Nooca (Jawaan / Kartoon)</Label>
                            <Input
                              placeholder="Jawaan ama Kartoon"
                              value={r.packLabel}
                              onChange={(e) => updateRow(r.key, { packLabel: e.target.value })}
                              className="h-9 bg-card text-sm"
                            />
                          </div>
                        </div>
                        <div className="grid grid-cols-2 gap-2">
                          <div className="space-y-1">
                            <Label className="text-[11px]">Inta ku jirta halkii mid</Label>
                            <Input
                              type="number"
                              step="any"
                              min="1"
                              inputMode="decimal"
                              placeholder="50 ama 20"
                              value={r.unitsPerPack}
                              onChange={(e) => updateRow(r.key, { unitsPerPack: e.target.value })}
                              className="h-9 bg-card tabular-nums text-sm"
                            />
                          </div>
                          <div className="space-y-1">
                            <Label className="text-[11px]">Halbeegga laga jarayo</Label>
                            <Input
                              placeholder="kg ama Bac"
                              value={r.baseUnit}
                              onChange={(e) => updateRow(r.key, { baseUnit: e.target.value })}
                              className="h-9 bg-card text-sm"
                            />
                          </div>
                        </div>
                        {packTotal > 0 && (
                          <p className="text-[11px] font-semibold text-emerald-700 dark:text-emerald-300 bg-emerald-50 dark:bg-emerald-950/40 rounded-lg px-2.5 py-1.5">
                            Wadarta guud: {r.packCount} {r.packLabel} = {packTotal} {r.baseUnit}
                          </p>
                        )}
                      </div>
                    )}
                  </div>
                );
              })}
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setDepositOpen(false)}>
                Ka noqo
              </Button>
              <Button type="submit" disabled={creating}>
                {creating ? 'Waa la kaydinayaa...' : 'Kaydi Dhigashada'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      {/* Withdraw / Deduct Modal */}
      <Dialog open={Boolean(withdrawTarget)} onOpenChange={(v) => !v && setWithdrawTarget(null)}>
        <DialogContent className="max-w-sm">
          <DialogHeader>
            <DialogTitle>Ka Jar — {withdrawTarget?.productName}</DialogTitle>
            <DialogDescription>
              Macmiil: <strong>{withdrawTarget?.customerName}</strong> • Haraa:{' '}
              <strong>
                {withdrawTarget?.remainingQuantity} {withdrawTarget?.baseUnit}
              </strong>
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleWithdrawSubmit} className="space-y-3.5">
            <div className="space-y-1.5">
              <Label>Inta uu hadda qaatay ({withdrawTarget?.baseUnit}) *</Label>
              <Input
                type="number"
                step="any"
                min="0.01"
                max={withdrawTarget?.remainingQuantity}
                inputMode="decimal"
                placeholder={`tusaale: 1, 2, 5 (${withdrawTarget?.baseUnit})`}
                value={withdrawQty}
                onChange={(e) => setWithdrawQty(e.target.value)}
                className="tabular-nums font-bold text-base"
                required
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {[1, 2, 5, 10]
                  .filter((n) => n < (withdrawTarget?.remainingQuantity ?? 0))
                  .map((n) => (
                    <button
                      key={n}
                      type="button"
                      onClick={() => setWithdrawQty(String(n))}
                      className="rounded-lg border border-border bg-secondary/60 px-2.5 py-1 text-xs font-semibold hover:bg-accent"
                    >
                      {n} {withdrawTarget?.baseUnit}
                    </button>
                  ))}
                <button
                  type="button"
                  onClick={() => setWithdrawQty(String(withdrawTarget?.remainingQuantity ?? 0))}
                  className="rounded-lg border border-primary/40 bg-primary/10 px-2.5 py-1 text-xs font-semibold text-primary hover:bg-primary/20"
                >
                  Dhammaan ({withdrawTarget?.remainingQuantity})
                </button>
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Faallo (Optional)</Label>
              <Input
                placeholder="tusaale: Isagaa qaatay / Wiilkiisa"
                value={withdrawNote}
                onChange={(e) => setWithdrawNote(e.target.value)}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setWithdrawTarget(null)}>
                Ka noqo
              </Button>
              <Button type="submit" disabled={withdrawing}>
                {withdrawing ? 'Waa laga jarayaa...' : 'Xaqiiji Ka Jaridda'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title={`Tirtir "${deleteTarget?.productName}"?`}
        description="Tani waxay tirtiraysaa diiwaanka dhigashadan."
        confirmLabel="Tirtir"
        destructive
        loading={deleting}
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            await deleteStoredGood(deleteTarget.id).unwrap();
            toast.success('Waa la tirtiray.');
            setDeleteTarget(null);
          } catch (err: any) {
            toast.error(err?.data?.error?.message || 'Tirtiriddu way fashilantay.');
          }
        }}
      />
    </div>
  );
}
