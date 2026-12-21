import { useState } from 'react';
import { useTranslation } from 'react-i18next';
import { Edit, Package, Plus, Search, Trash2 } from 'lucide-react';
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
  useCreateProductMutation,
  useDeleteProductMutation,
  useGetMeQuery,
  useGetProductsQuery,
  useUpdateProductMutation,
} from '@/services/api';
import { formatMoney, minorToInputString, parseMoneyInputToMinor } from '@/utils/money';

export function ProductsPage() {
  const { t } = useTranslation();
  const { data: meRes } = useGetMeQuery();
  const currency = meRes?.data.business?.currency ?? 'USD';
  const minorDigits = meRes?.data.business?.minorUnitDigits ?? 2;

  const [search, setSearch] = useState('');
  const { data: res, isLoading } = useGetProductsQuery({ search: search.trim() || undefined });
  const [createProduct, { isLoading: creating }] = useCreateProductMutation();
  const [updateProduct, { isLoading: updating }] = useUpdateProductMutation();
  const [deleteProduct, { isLoading: deleting }] = useDeleteProductMutation();

  const [modalOpen, setModalOpen] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [deleteTarget, setDeleteTarget] = useState<any>(null);

  const [form, setForm] = useState({
    name: '',
    unit: 'pcs',
    priceInput: '',
    category: 'General',
    notes: '',
  });

  const products = res?.data ?? [];

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', unit: 'pcs', priceInput: '', category: 'General', notes: '' });
    setModalOpen(true);
  };

  const openEdit = (p: any) => {
    setEditing(p);
    setForm({
      name: p.name,
      unit: p.unit || 'pcs',
      priceInput: p.defaultPriceMinor > 0 ? minorToInputString(p.defaultPriceMinor, minorDigits) : '',
      category: p.category || 'General',
      notes: p.notes || '',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    const defaultPriceMinor = form.priceInput.trim()
      ? parseMoneyInputToMinor(form.priceInput, minorDigits) ?? 0
      : 0;

    try {
      const payload = {
        name: form.name.trim(),
        unit: form.unit.trim() || 'pcs',
        defaultPriceMinor,
        category: form.category.trim() || 'General',
        notes: form.notes.trim(),
      };
      if (editing) {
        await updateProduct({ id: editing.id, body: payload }).unwrap();
        toast.success('Product updated.');
      } else {
        await createProduct(payload).unwrap();
        toast.success(`Product "${payload.name}" added.`);
      }
      setModalOpen(false);
    } catch (err: any) {
      toast.error(err?.data?.error?.message || 'Failed to save product.');
    }
  };

  return (
    <div className="space-y-5">
      <PageHeader
        title={t('nav.products')}
        subtitle="Ku diiwaangeli magacyada alaabaha si marka qof deyn qaato aad degdeg ugu doorato."
        actions={
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Add Product
          </Button>
        }
      />

      <Card className="p-3 sm:p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Search product name or category..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </Card>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-24 rounded-2xl" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <EmptyState
          icon={Package}
          title="No products added yet"
          description="Add your products (e.g. Bariis 50kg, Saliid 20L, Sonkor) so you can select them quickly when issuing customer debts."
          action={
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Add First Product
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {products.map((p: any) => (
            <Card key={p.id} className="p-4 flex items-center justify-between gap-3 hover:border-primary/40 transition-colors">
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Package className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-foreground truncate">{p.name}</p>
                  <p className="text-xs text-muted-foreground">
                    {p.category} • {p.unit}
                  </p>
                  <p className="text-xs font-bold tabular-nums text-primary mt-0.5">
                    {p.defaultPriceMinor > 0
                      ? formatMoney(p.defaultPriceMinor, currency, minorDigits)
                      : 'Flexible price'}
                  </p>
                </div>
              </div>
              <div className="flex items-center gap-1 shrink-0">
                <Button variant="ghost" size="icon" onClick={() => openEdit(p)} aria-label="Edit">
                  <Edit className="h-4 w-4" />
                </Button>
                <Button
                  variant="ghost"
                  size="icon"
                  className="text-destructive"
                  onClick={() => setDeleteTarget(p)}
                  aria-label="Delete"
                >
                  <Trash2 className="h-4 w-4" />
                </Button>
              </div>
            </Card>
          ))}
        </div>
      )}

      <Dialog open={modalOpen} onOpenChange={setModalOpen}>
        <DialogContent className="max-w-md">
          <DialogHeader>
            <DialogTitle>{editing ? 'Edit Product' : 'Add Product'}</DialogTitle>
            <DialogDescription>
              Saved products can be selected directly when recording a new customer debt.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-3.5">
            <div className="space-y-1">
              <Label>Product Name *</Label>
              <Input
                placeholder="e.g. Bariis 50kg / Saliid 20L"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>
            <div className="grid grid-cols-2 gap-3">
              <div className="space-y-1">
                <Label>Default Price ({currency})</Label>
                <Input
                  inputMode="decimal"
                  placeholder="0.00 (optional)"
                  value={form.priceInput}
                  onChange={(e) => setForm({ ...form, priceInput: e.target.value })}
                  className="tabular-nums"
                />
              </div>
              <div className="space-y-1">
                <Label>Unit</Label>
                <Input
                  placeholder="kg, carton, pcs"
                  value={form.unit}
                  onChange={(e) => setForm({ ...form, unit: e.target.value })}
                />
              </div>
            </div>
            <div className="space-y-1">
              <Label>Category</Label>
              <Input
                placeholder="e.g. Raashin, Electronics, Hardware"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              />
            </div>
            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Cancel
              </Button>
              <Button type="submit" disabled={creating || updating}>
                {creating || updating ? 'Saving...' : editing ? 'Save Changes' : 'Add Product'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title={`Remove "${deleteTarget?.name}"?`}
        description="This hides the product from your catalog without affecting past debt descriptions."
        confirmLabel="Remove"
        destructive
        loading={deleting}
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            await deleteProduct(deleteTarget.id).unwrap();
            toast.success('Product removed.');
            setDeleteTarget(null);
          } catch (err: any) {
            toast.error(err?.data?.error?.message || 'Delete failed.');
          }
        }}
      />
    </div>
  );
}
