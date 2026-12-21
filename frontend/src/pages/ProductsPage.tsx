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
  useGetProductsQuery,
  useUpdateProductMutation,
} from '@/services/api';

const QUICK_UNITS = ['kg', 'Bac', 'Litir', 'Xabbo', 'Kartoon', 'Jawaan'];

export function ProductsPage() {
  const { t } = useTranslation();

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
    unit: 'kg',
    category: 'Raashin',
  });

  const products = res?.data ?? [];

  const openCreate = () => {
    setEditing(null);
    setForm({ name: '', unit: 'kg', category: 'Raashin' });
    setModalOpen(true);
  };

  const openEdit = (p: any) => {
    setEditing(p);
    setForm({
      name: p.name,
      unit: p.unit || 'kg',
      category: p.category || 'Raashin',
    });
    setModalOpen(true);
  };

  const handleSave = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!form.name.trim()) {
      toast.error('Geli magaca alaabta.');
      return;
    }
    try {
      const payload = {
        name: form.name.trim(),
        unit: form.unit.trim() || 'kg',
        defaultPriceMinor: 0,
        category: form.category.trim() || 'General',
      };
      if (editing) {
        await updateProduct({ id: editing.id, body: payload }).unwrap();
        toast.success('Alaabta waa la cusboonaysiiyay.');
      } else {
        await createProduct(payload).unwrap();
        toast.success(`"${payload.name} (${payload.unit})" waa la diiwaangeliyay.`);
      }
      setModalOpen(false);
    } catch (err: any) {
      toast.error(err?.data?.error?.message || 'Kaydinta alaabta way fashilantay.');
    }
  };

  return (
    <div className="space-y-4">
      <PageHeader
        title={t('nav.products')}
        subtitle="Diiwaangeli magacyada alaabaha iyo halbeeggooda (tusaale: Bariis — kg). Qiimaha waxaa la qoraa marka deynta la diiwaangelinayo."
        actions={
          <Button size="sm" onClick={openCreate}>
            <Plus className="h-4 w-4" />
            Ku dar Alaab
          </Button>
        }
      />

      <Card className="p-3 sm:p-4">
        <div className="relative">
          <Search className="absolute left-3 top-1/2 -translate-y-1/2 h-4 w-4 text-muted-foreground" />
          <Input
            className="pl-9"
            placeholder="Raadi magaca alaabta ama halbeegga (kg, Litir...)"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
      </Card>

      {isLoading ? (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
          {[1, 2, 3].map((i) => (
            <Skeleton key={i} className="h-20 rounded-2xl" />
          ))}
        </div>
      ) : products.length === 0 ? (
        <EmptyState
          icon={Package}
          title="Weli alaab laguma diiwaangelin"
          description="Ku dar magacyada alaabahaaga sida Bariis (kg), Baasto (kg), Saliid (Litir) si marka qof deyn qaato aad degdeg ugu xulato."
          action={
            <Button size="sm" onClick={openCreate}>
              <Plus className="h-4 w-4" />
              Ku dar Alaabtii Ugu Horraysay
            </Button>
          }
        />
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5 sm:gap-3">
          {products.map((p: any) => (
            <Card
              key={p.id}
              className="p-3.5 flex items-center justify-between gap-3 hover:border-primary/40 transition-colors"
            >
              <div className="flex items-center gap-3 min-w-0">
                <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-xl bg-primary/10 text-primary">
                  <Package className="h-5 w-5" />
                </div>
                <div className="min-w-0">
                  <p className="font-semibold text-sm text-foreground truncate">{p.name}</p>
                  <div className="flex items-center gap-1.5 mt-0.5">
                    <span className="inline-flex items-center rounded-md bg-emerald-50 dark:bg-emerald-950/50 px-2 py-0.5 text-[11px] font-bold text-emerald-700 dark:text-emerald-300">
                      {p.unit || 'kg'}
                    </span>
                    {p.category && (
                      <span className="text-[11px] text-muted-foreground truncate">{p.category}</span>
                    )}
                  </div>
                </div>
              </div>
              <div className="flex items-center gap-0.5 shrink-0">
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
            <DialogTitle>{editing ? 'Wax ka beddel Alaabta' : 'Ku dar Alaab Cusub'}</DialogTitle>
            <DialogDescription>
              Geli magaca alaabta iyo halbeeggeeda (Unit) oo keliya — tusaale: Bariis → kg.
            </DialogDescription>
          </DialogHeader>
          <form onSubmit={handleSave} className="space-y-4">
            <div className="space-y-1.5">
              <Label>Magaca Alaabta *</Label>
              <Input
                placeholder="tusaale: Bariis, Baasto, Sonkor, Saliid"
                value={form.name}
                onChange={(e) => setForm({ ...form, name: e.target.value })}
                required
              />
            </div>

            <div className="space-y-1.5">
              <Label>Halbeegga (Unit) *</Label>
              <Input
                placeholder="kg, Bac, Litir, Xabbo..."
                value={form.unit}
                onChange={(e) => setForm({ ...form, unit: e.target.value })}
                required
              />
              <div className="flex flex-wrap gap-1.5 pt-1">
                {QUICK_UNITS.map((u) => (
                  <button
                    key={u}
                    type="button"
                    onClick={() => setForm({ ...form, unit: u })}
                    className={`rounded-lg px-2.5 py-1 text-xs font-semibold border transition-colors ${
                      form.unit.toLowerCase() === u.toLowerCase()
                        ? 'border-primary bg-primary text-white'
                        : 'border-border bg-secondary/60 text-foreground hover:bg-accent'
                    }`}
                  >
                    {u}
                  </button>
                ))}
              </div>
            </div>

            <div className="space-y-1.5">
              <Label>Qaybta (Optional)</Label>
              <Input
                placeholder="tusaale: Raashin, Cabitaan, Bagaash"
                value={form.category}
                onChange={(e) => setForm({ ...form, category: e.target.value })}
              />
            </div>

            <DialogFooter>
              <Button type="button" variant="outline" onClick={() => setModalOpen(false)}>
                Ka noqo
              </Button>
              <Button type="submit" disabled={creating || updating}>
                {creating || updating ? 'Waa la kaydinayaa...' : editing ? 'Kaydi Isbeddelka' : 'Kaydi Alaabta'}
              </Button>
            </DialogFooter>
          </form>
        </DialogContent>
      </Dialog>

      <ConfirmDialog
        open={Boolean(deleteTarget)}
        onOpenChange={(v) => !v && setDeleteTarget(null)}
        title={`Ka saar "${deleteTarget?.name}"?`}
        description="Tani waxay alaabta ka qarinaysaa liiska iyadoo aan waxba u dhimayn deymihii hore."
        confirmLabel="Ka saar"
        destructive
        loading={deleting}
        onConfirm={async () => {
          if (!deleteTarget) return;
          try {
            await deleteProduct(deleteTarget.id).unwrap();
            toast.success('Alaabta waa la saaray.');
            setDeleteTarget(null);
          } catch (err: any) {
            toast.error(err?.data?.error?.message || 'Tirtiriddu way fashilantay.');
          }
        }}
      />
    </div>
  );
}
