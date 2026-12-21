import { useEffect, useMemo, useState } from 'react';
import { toast } from 'sonner';
import { AlertCircle, Plus, Trash2 } from 'lucide-react';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';
import { Button } from '@/components/ui/button';
import { Input, Textarea } from '@/components/ui/input';
import { Label } from '@/components/ui/label';
import {
  SmartCustomerPicker,
  type SmartCustomerSelection,
} from '@/components/shared/SmartCustomerPicker';
import {
  useCreateDebtMutation,
  useCreateProductMutation,
  useGetCustomersQuery,
  useGetMeQuery,
  useGetProductsQuery,
} from '@/services/api';
import { formatMoney, parseMoneyInputToMinor } from '@/utils/money';
import { useOnlineStatus } from '@/hooks/useOnlineStatus';
import type { DebtCategory } from '@/types';

interface DebtProductLine {
  key: string;
  productId: string; // '' | '__NEW__' | actual product id
  customName: string;
  customUnit: string;
  quantity: string;
  amountInput: string;
}

function makeEmptyLine(): DebtProductLine {
  return {
    key: crypto.randomUUID(),
    productId: '',
    customName: '',
    customUnit: 'kg',
    quantity: '1',
    amountInput: '',
  };
}

export function DebtFormDialog({
  open,
  onOpenChange,
  defaultCustomerId,
}: {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  defaultCustomerId?: string;
}) {
  const isOnline = useOnlineStatus();
  const { data: meData } = useGetMeQuery();
  const { data: customersRes } = useGetCustomersQuery(
    { status: 'ACTIVE', limit: 200 },
    { skip: !open }
  );
  const { data: productsRes } = useGetProductsQuery(undefined, { skip: !open });
  const [createDebt, { isLoading }] = useCreateDebtMutation();
  const [createProduct] = useCreateProductMutation();

  const business = meData?.data.business;
  const currency = business?.currency ?? 'USD';
  const minorDigits = business?.minorUnitDigits ?? 2;

  const customers = useMemo(() => customersRes?.data ?? [], [customersRes]);
  const products = useMemo(() => productsRes?.data ?? [], [productsRes]);

  const [customerSel, setCustomerSel] = useState<SmartCustomerSelection | null>(null);
  const [category, setCategory] = useState<DebtCategory>('PRODUCT_PURCHASE');
  const [lines, setLines] = useState<DebtProductLine[]>(() => [makeEmptyLine()]);
  const [manualAmount, setManualAmount] = useState('');
  const [manualDescription, setManualDescription] = useState('');
  const [issuedAt, setIssuedAt] = useState(() => new Date().toISOString().slice(0, 10));
  const [dueDate, setDueDate] = useState('');
  const [notes, setNotes] = useState('');
  const [idempotencyKey, setIdempotencyKey] = useState(() => crypto.randomUUID());

  useEffect(() => {
    if (open) {
      if (defaultCustomerId) {
        const found = customers.find((c) => c.id === defaultCustomerId);
        setCustomerSel(
          found
            ? { mode: 'existing', customerId: found.id, customer: found }
            : null
        );
      } else {
        setCustomerSel(null);
      }
      setCategory('PRODUCT_PURCHASE');
      setLines([makeEmptyLine()]);
      setManualAmount('');
      setManualDescription('');
      setIssuedAt(new Date().toISOString().slice(0, 10));
      setDueDate('');
      setNotes('');
      setIdempotencyKey(crypto.randomUUID());
    }
  }, [open, defaultCustomerId, customers]);

  const isProductMode = category === 'PRODUCT_PURCHASE';

  const productLookup = useMemo(() => {
    const map = new Map<string, any>();
    for (const p of products) map.set(p.id, p);
    return map;
  }, [products]);

  const linesTotalMinor = useMemo(() => {
    return lines.reduce((sum, l) => {
      const m = parseMoneyInputToMinor(l.amountInput, minorDigits) ?? 0;
      return sum + (m > 0 ? m : 0);
    }, 0);
  }, [lines, minorDigits]);

  const computedDescription = useMemo(() => {
    const parts: string[] = [];
    for (const l of lines) {
      const prod = l.productId && l.productId !== '__NEW__' ? productLookup.get(l.productId) : null;
      const name = l.productId === '__NEW__' ? l.customName.trim() : prod?.name || '';
      const unit = l.productId === '__NEW__' ? l.customUnit.trim() || 'kg' : prod?.unit || 'kg';
      const qty = l.quantity.trim() || '1';
      const amtMinor = parseMoneyInputToMinor(l.amountInput, minorDigits) ?? 0;
      if (name && amtMinor > 0) {
        parts.push(`${qty}${unit} ${name} (${formatMoney(amtMinor, currency, minorDigits)})`);
      }
    }
    return parts.join(', ');
  }, [lines, productLookup, currency, minorDigits]);

  const parsedMinor = isProductMode
    ? linesTotalMinor
    : parseMoneyInputToMinor(manualAmount, minorDigits) ?? 0;

  const currentBalanceMinor =
    customerSel?.mode === 'existing' ? customerSel.customer?.outstandingBalanceMinor ?? 0 : 0;
  const expectedBalanceMinor = currentBalanceMinor + parsedMinor;

  const updateLine = (key: string, patch: Partial<DebtProductLine>) => {
    setLines((prev) => prev.map((l) => (l.key === key ? { ...l, ...patch } : l)));
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isOnline) {
      toast.error('Internet ayaa loo baahan yahay si deyn loo diiwaangeliyo.');
      return;
    }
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
        toast.error('Geli lambarka taleefanka macmiilka cusub.');
        return;
      }
    }

    let finalDescription = manualDescription.trim();

    if (isProductMode) {
      const validLines = lines.filter((l) => {
        const hasName =
          l.productId === '__NEW__' ? l.customName.trim().length > 0 : Boolean(l.productId);
        const amt = parseMoneyInputToMinor(l.amountInput, minorDigits) ?? 0;
        return hasName && amt > 0;
      });

      if (validLines.length === 0) {
        toast.error('Geli ugu yaraan hal alaab iyo lacagteeda.');
        return;
      }

      // Auto-register any new products typed inline
      for (const l of validLines) {
        if (l.productId === '__NEW__' && l.customName.trim()) {
          const alreadyExists = products.some(
            (p: any) => p.name.toLowerCase() === l.customName.trim().toLowerCase()
          );
          if (!alreadyExists) {
            try {
              await createProduct({
                name: l.customName.trim(),
                unit: l.customUnit.trim() || 'kg',
                defaultPriceMinor: 0,
                category: 'Raashin',
              }).unwrap();
            } catch {
              // Do not block debt creation if product already exists
            }
          }
        }
      }

      finalDescription = computedDescription;
    } else if (finalDescription.length < 2) {
      toast.error('Geli sharraxaad kooban.');
      return;
    }

    if (parsedMinor <= 0) {
      toast.error('Geli lacag ka weyn 0.');
      return;
    }

    try {
      const payload: Record<string, unknown> = {
        amountMinor: parsedMinor,
        category,
        description: finalDescription,
        issuedAt,
        dueDate: dueDate || null,
        notes: notes.trim(),
      };

      if (customerSel.mode === 'existing') {
        payload.customerId = customerSel.customerId;
      } else if (customerSel.newCustomer) {
        payload.newCustomer = {
          fullName: customerSel.newCustomer.fullName.trim(),
          phone: customerSel.newCustomer.phone.trim(),
          address: customerSel.newCustomer.address.trim(),
        };
      }

      const res = await createDebt({
        body: payload,
        idempotencyKey,
      }).unwrap();

      toast.success(
        customerSel.mode === 'new'
          ? `Macmiilka cusub & Deynta ${res.data.debtCode} waa la diiwaangeliyay.`
          : `Deynta ${res.data.debtCode} waa la diiwaangeliyay.`
      );
      onOpenChange(false);
    } catch (err: any) {
      toast.error(err?.data?.error?.message || 'Kaydinta deynta way fashilantay.');
    }
  };

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent className="max-w-lg max-h-[92vh] overflow-y-auto">
        <DialogHeader>
          <DialogTitle>Ku dar Deyn Cusub</DialogTitle>
          <DialogDescription>
            Qor magaca qofka, xulo alaabaha uu qaatay iyo qiimahooda. Haddii alaabtu aysan liiska ku jirin, toos u qor way is-diiwaangelinaysaa.
          </DialogDescription>
        </DialogHeader>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* Single Smart Customer Autocomplete */}
          <SmartCustomerPicker
            customers={customers}
            value={customerSel}
            onChange={setCustomerSel}
            currency={currency}
            minorDigits={minorDigits}
            disabled={Boolean(defaultCustomerId)}
          />

          <div className="space-y-1.5">
            <Label htmlFor="debt-category">Nooca Deynta</Label>
            <select
              id="debt-category"
              value={category}
              onChange={(e) => setCategory(e.target.value as DebtCategory)}
              className="flex h-10 w-full rounded-lg border border-input bg-background px-3 py-2 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
            >
              <option value="PRODUCT_PURCHASE">Alaab Iibsi (Product Purchase)</option>
              <option value="CASH_LOAN">Lacag Amaah (Cash Loan)</option>
              <option value="SERVICE">Adeeg (Service)</option>
              <option value="OTHER">Kale (Other)</option>
            </select>
          </div>

          {isProductMode ? (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <Label>Alaabaha uu qaatay *</Label>
                <Button
                  type="button"
                  variant="outline"
                  size="sm"
                  className="h-7 px-2.5 text-xs"
                  onClick={() => setLines((prev) => [...prev, makeEmptyLine()])}
                >
                  <Plus className="h-3.5 w-3.5" />
                  Alaab kale
                </Button>
              </div>

              <div className="space-y-2.5">
                {lines.map((line, idx) => {
                  const selectedProd =
                    line.productId && line.productId !== '__NEW__'
                      ? productLookup.get(line.productId)
                      : null;
                  const activeUnit =
                    line.productId === '__NEW__'
                      ? line.customUnit || 'kg'
                      : selectedProd?.unit || 'kg';

                  return (
                    <div
                      key={line.key}
                      className="rounded-xl border border-border bg-secondary/35 p-3 space-y-2.5"
                    >
                      <div className="flex items-center justify-between gap-2">
                        <span className="text-[11px] font-semibold text-muted-foreground">
                          Alaabta #{idx + 1}
                        </span>
                        {lines.length > 1 && (
                          <button
                            type="button"
                            onClick={() => setLines((prev) => prev.filter((l) => l.key !== line.key))}
                            className="text-destructive hover:opacity-80 p-0.5"
                            aria-label="Remove item"
                          >
                            <Trash2 className="h-3.5 w-3.5" />
                          </button>
                        )}
                      </div>

                      <select
                        value={line.productId}
                        onChange={(e) => updateLine(line.key, { productId: e.target.value })}
                        className="flex h-9 w-full rounded-lg border border-input bg-card px-2.5 text-sm text-foreground focus:outline-none focus:ring-2 focus:ring-ring"
                      >
                        <option value="">Dooro alaab...</option>
                        {products.map((p: any) => (
                          <option key={p.id} value={p.id}>
                            {p.name} ({p.unit || 'kg'})
                          </option>
                        ))}
                        <option value="__NEW__">+ Alaab cusub (aan liiska ku jirin)</option>
                      </select>

                      {line.productId === '__NEW__' && (
                        <div className="grid grid-cols-3 gap-2">
                          <div className="col-span-2">
                            <Input
                              placeholder="Magaca alaabta cusub (tusaale: Sonkor)"
                              value={line.customName}
                              onChange={(e) => updateLine(line.key, { customName: e.target.value })}
                              className="h-9 bg-card text-sm"
                            />
                          </div>
                          <div>
                            <Input
                              placeholder="Unit (kg)"
                              value={line.customUnit}
                              onChange={(e) => updateLine(line.key, { customUnit: e.target.value })}
                              className="h-9 bg-card text-sm"
                            />
                          </div>
                        </div>
                      )}

                      <div className="grid grid-cols-2 gap-2">
                        <div className="relative">
                          <Input
                            type="number"
                            step="any"
                            min="0.01"
                            inputMode="decimal"
                            placeholder="Tirada"
                            value={line.quantity}
                            onChange={(e) => updateLine(line.key, { quantity: e.target.value })}
                            className="h-9 bg-card pr-12 tabular-nums text-sm"
                          />
                          <span className="pointer-events-none absolute right-2.5 top-1/2 -translate-y-1/2 rounded bg-secondary px-1.5 py-0.5 text-[10px] font-bold text-muted-foreground">
                            {activeUnit}
                          </span>
                        </div>
                        <div className="relative">
                          <Input
                            inputMode="decimal"
                            placeholder={`Lacagta (${currency})`}
                            value={line.amountInput}
                            onChange={(e) => updateLine(line.key, { amountInput: e.target.value })}
                            className="h-9 bg-card tabular-nums font-semibold text-sm"
                          />
                        </div>
                      </div>
                    </div>
                  );
                })}
              </div>

              {computedDescription && (
                <div className="rounded-lg bg-emerald-50/70 dark:bg-emerald-950/30 border border-emerald-200/70 dark:border-emerald-900 px-3 py-2 text-xs text-emerald-900 dark:text-emerald-200">
                  <span className="font-semibold">Faahfaahinta:</span> {computedDescription}
                </div>
              )}
            </div>
          ) : (
            <div className="space-y-3">
              <div className="space-y-1.5">
                <Label htmlFor="debt-amount">Lacagta ({currency}) *</Label>
                <Input
                  id="debt-amount"
                  inputMode="decimal"
                  placeholder="0.00"
                  value={manualAmount}
                  onChange={(e) => setManualAmount(e.target.value)}
                  className="tabular-nums font-medium"
                  required
                />
              </div>
              <div className="space-y-1.5">
                <Label htmlFor="debt-desc">Sharraxaad *</Label>
                <Input
                  id="debt-desc"
                  placeholder="tusaale: Amaah lacag caddaan ah"
                  value={manualDescription}
                  onChange={(e) => setManualDescription(e.target.value)}
                  required
                />
              </div>
            </div>
          )}

          <div className="grid grid-cols-2 gap-3">
            <div className="space-y-1.5">
              <Label htmlFor="debt-issued">Taariikhda</Label>
              <Input
                id="debt-issued"
                type="date"
                value={issuedAt}
                onChange={(e) => setIssuedAt(e.target.value)}
              />
            </div>
            <div className="space-y-1.5">
              <Label htmlFor="debt-due">Xilliga Bixinta (Optional)</Label>
              <Input
                id="debt-due"
                type="date"
                value={dueDate}
                onChange={(e) => setDueDate(e.target.value)}
              />
            </div>
          </div>

          <div className="space-y-1.5">
            <Label htmlFor="debt-notes">Fiiro gaar ah (Notes)</Label>
            <Textarea
              id="debt-notes"
              placeholder="Faallo dheeraad ah (optional)"
              value={notes}
              onChange={(e) => setNotes(e.target.value)}
              rows={2}
            />
          </div>

          {/* Pre-submission balance preview */}
          {customerSel && (
            <div className="rounded-xl border border-border bg-secondary/50 p-3 space-y-1 text-xs sm:text-sm">
              <div className="flex justify-between text-muted-foreground">
                <span>Haraagii Hore</span>
                <span className="tabular-nums font-medium text-foreground">
                  {formatMoney(currentBalanceMinor, currency, minorDigits)}
                </span>
              </div>
              <div className="flex justify-between text-muted-foreground">
                <span>Deynta Cusub</span>
                <span className="tabular-nums font-medium text-amber-600 dark:text-amber-400">
                  + {formatMoney(parsedMinor, currency, minorDigits)}
                </span>
              </div>
              <div className="flex justify-between border-t border-border pt-1.5 font-semibold text-foreground">
                <span>Wadarta Haraaga Cusub</span>
                <span className="tabular-nums text-primary">
                  {formatMoney(expectedBalanceMinor, currency, minorDigits)}
                </span>
              </div>
            </div>
          )}

          {!isOnline && (
            <div className="flex items-center gap-2 rounded-lg bg-red-50 dark:bg-red-950/40 p-2.5 text-xs text-red-700 dark:text-red-300">
              <AlertCircle className="h-4 w-4 shrink-0" />
              <span>Offline — ku xir internet-ka si aad u kaydiso.</span>
            </div>
          )}

          <DialogFooter>
            <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
              Ka noqo
            </Button>
            <Button type="submit" disabled={isLoading || !isOnline}>
              {isLoading ? 'Waa la kaydinayaa...' : 'Kaydi Deynta'}
            </Button>
          </DialogFooter>
        </form>
      </DialogContent>
    </Dialog>
  );
}
