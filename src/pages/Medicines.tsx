import { useEffect, useMemo, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import type { ListQuery } from '../../shared/types';
import { entity } from '../lib/api';
import { useAuth } from '../lib/auth';
import { addDaysIso, fmtDate, fmtMoney, todayIso } from '../lib/format';
import type { Medicine } from '../lib/types';
import { Badge, DataTable, ExportButton, Modal, SelectInput, TextInput, useToast, type Column } from '../ui';

const medicines = entity<Medicine>('medicines');
const FORMS = ['أقراص', 'كبسولات', 'شراب', 'حقن', 'كريم', 'جل', 'نقط', 'بخاخ', 'محلول', 'لوشن'];
const empty = { name: '', generic_name: '', form: 'أقراص', strength: '', category: '', stock: '0', min_stock: '10', price: '0', expiry_date: '' };
type Form = typeof empty;
type View = 'all' | 'low' | 'out' | 'expired' | 'expiring';

export default function Medicines() {
  const { hasRole } = useAuth();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const canWrite = hasRole('admin', 'manager');
  const canDelete = hasRole('admin', 'manager');
  const [reload, setReload] = useState(0);
  const [editing, setEditing] = useState<{ id?: number; form: Form } | null>(null);
  const [error, setError] = useState('');
  const [view, setView] = useState<View>(() => {
    const v = params.get('view');
    return v === 'low' || v === 'out' || v === 'expired' || v === 'expiring' ? v : 'all';
  });
  const [kpi, setKpi] = useState({ total: 0, low: 0, expired: 0, expiring: 0 });
  const query = useRef<ListQuery>({});

  const today = todayIso();
  const yesterday = addDaysIso(today, -1);
  const in30 = addDaysIso(today, 30);

  // Deep links: ?new=1 opens the add form, ?q= and ?view= seed the table.
  useEffect(() => {
    if (params.get('new')) { setError(''); setEditing({ form: empty }); }
    if (params.get('new')) { const p = new URLSearchParams(params); p.delete('new'); setParams(p, { replace: true }); }
  }, [params, setParams]);

  useEffect(() => {
    let alive = true;
    const load = async () => {
      try {
        const [all, low, expired, expiring] = await Promise.all([
          medicines.list({ pageSize: 1, filters: {} }),
          medicines.list({ pageSize: 1, filters: { is_low: 1 } }),
          medicines.list({ pageSize: 1, filters: { expiry_date__lte: yesterday } }),
          medicines.list({ pageSize: 1, filters: { expiry_date__gte: today, expiry_date__lte: in30 } })
        ]);
        if (alive) setKpi({ total: all.total, low: low.total, expired: expired.total, expiring: expiring.total });
      } catch (e) { if (alive) toast.push((e as Error).message, 'error'); }
    };
    void load();
    return () => { alive = false; };
  }, [reload, today, yesterday, in30, toast]);

  const filters = useMemo<ListQuery['filters']>((): ListQuery['filters'] => {
    switch (view) {
      case 'low': return { is_low: 1 };
      case 'out': return { stock: 0 };
      case 'expired': return { expiry_date__lte: yesterday };
      case 'expiring': return { expiry_date__gte: today, expiry_date__lte: in30 };
      default: return undefined;
    }
  }, [view, today, yesterday, in30]);

  const columns: Column<Medicine>[] = [
    {
      key: 'name', header: 'اسم الدواء', sortable: true,
      render: (r) => <div>{r.name}{r.generic_name && <small className="muted" style={{ display: 'block' }}>{r.generic_name}</small>}</div>
    },
    { key: 'form', header: 'الشكل والتركيز', sortable: true, render: (r) => `${r.form}${r.strength ? ` · ${r.strength}` : ''}` },
    { key: 'category', header: 'التصنيف', sortable: true, render: (r) => r.category || '-' },
    {
      key: 'stock', header: 'المخزون', sortable: true,
      render: (r) => <Badge tone={r.stock === 0 ? 'danger' : r.is_low ? 'warning' : 'success'}>{r.stock === 0 ? 'نفد' : r.stock}</Badge>
    },
    { key: 'price', header: 'السعر', sortable: true, render: (r) => fmtMoney(r.price) },
    {
      key: 'expiry_date', header: 'تاريخ الصلاحية', sortable: true,
      render: (r) => {
        if (!r.expiry_date) return '-';
        const expired = r.expiry_date < today;
        const soon = !expired && r.expiry_date <= in30;
        return (
          <span className="row-gap">
            {fmtDate(r.expiry_date)}
            {expired && <Badge tone="danger">منتهي</Badge>}
            {soon && <Badge tone="warning">قريب</Badge>}
          </span>
        );
      }
    }
  ];

  const save = async () => {
    if (!editing) return;
    const f = editing.form;
    const data: Partial<Medicine> = {
      name: f.name.trim(), generic_name: f.generic_name.trim() || null, form: f.form, strength: f.strength.trim() || null,
      category: f.category.trim() || null, stock: Number(f.stock) || 0, min_stock: Number(f.min_stock) || 0,
      price: Number(f.price) || 0, expiry_date: f.expiry_date || null
    };
    try {
      if (editing.id) await medicines.update(editing.id, data); else await medicines.create(data);
      toast.push('تم حفظ بيانات الدواء', 'success'); setEditing(null); setError(''); setReload((n) => n + 1);
    } catch (e) { setError((e as Error).message); }
  };
  const remove = async (r: Medicine) => {
    if (!confirm(`حذف الدواء "${r.name}"؟ لا يمكن التراجع.`)) return;
    try { await medicines.remove(r.id); toast.push('تم الحذف', 'success'); setReload((n) => n + 1); }
    catch (e) { toast.push((e as Error).message, 'error'); }
  };
  const getExport = async () => ({
    title: 'الأدوية',
    columns: [{ key: 'name', label: 'الاسم' }, { key: 'generic_name', label: 'الاسم العلمي' }, { key: 'form', label: 'الشكل' },
      { key: 'strength', label: 'التركيز' }, { key: 'category', label: 'التصنيف' }, { key: 'stock', label: 'الكمية' },
      { key: 'min_stock', label: 'حد الطلب' }, { key: 'price', label: 'السعر' }, { key: 'expiry_date', label: 'تاريخ الصلاحية' }],
    rows: await medicines.all(query.current)
  });
  const set = (k: keyof Form, v: string) => setEditing((e) => (e ? { ...e, form: { ...e.form, [k]: v } } : e));

  const kpis: { key: View; label: string; value: number }[] = [
    { key: 'all', label: 'إجمالي الأصناف', value: kpi.total },
    { key: 'low', label: 'مخزون منخفض', value: kpi.low },
    { key: 'expired', label: 'منتهية الصلاحية', value: kpi.expired },
    { key: 'expiring', label: 'تنتهي خلال 30 يوما', value: kpi.expiring }
  ];

  return (
    <>
      <div className="page-head">
        <div><h1>الأدوية</h1><div className="sub">إدارة مخزون الأدوية وتواريخ الصلاحية</div></div>
        <div className="toolbar">
          <ExportButton getData={getExport} />
          {canWrite && <button className="btn primary" onClick={() => { setError(''); setEditing({ form: empty }); }}><Plus size={16} />إضافة دواء</button>}
        </div>
      </div>
      <div className="kpi-row">
        {kpis.map((k) => (
          <button key={k.key} type="button" className="kpi" onClick={() => setView(k.key)}
            style={{ cursor: 'pointer', textAlign: 'start', font: 'inherit', borderColor: view === k.key ? 'var(--primary)' : undefined }}>
            <div className="k-label">{k.label}</div>
            <div className="k-val">{k.value}</div>
          </button>
        ))}
      </div>
      <div className="filters">
        <SelectInput label="العرض" value={view} onChange={(e) => setView(e.target.value as View)} options={[
          { value: 'all', label: 'كل الأصناف' }, { value: 'low', label: 'مخزون منخفض' }, { value: 'out', label: 'نفد المخزون' },
          { value: 'expired', label: 'منتهية الصلاحية' }, { value: 'expiring', label: 'تنتهي خلال 30 يوما' }
        ]} />
      </div>
      <DataTable<Medicine> columns={columns} fetch={medicines.list} reloadKey={reload} initialSearch={params.get('q') ?? ''}
        filters={filters} onQueryChange={(q) => { query.current = q; }}
        rowActions={(r) => (
          <div className="row-gap" style={{ justifyContent: 'flex-end' }}>
            {canWrite && <button className="btn sm" aria-label="تعديل" onClick={() => { setError(''); setEditing({ id: r.id, form: {
              name: r.name, generic_name: r.generic_name ?? '', form: r.form, strength: r.strength ?? '', category: r.category ?? '',
              stock: String(r.stock), min_stock: String(r.min_stock), price: String(r.price), expiry_date: r.expiry_date ?? '' } }); }}><Pencil size={14} /></button>}
            {canDelete && <button className="btn sm danger" aria-label="حذف" onClick={() => void remove(r)}><Trash2 size={14} /></button>}
          </div>
        )} />
      {editing && (
        <Modal title={editing.id ? 'تعديل بيانات الدواء' : 'إضافة دواء جديد'} onClose={() => setEditing(null)}
          footer={<><button className="btn primary" onClick={() => void save()}>حفظ</button><button className="btn" onClick={() => setEditing(null)}>إلغاء</button></>}>
          {error && <div className="error-box">{error}</div>}
          <TextInput label="اسم الدواء *" value={editing.form.name} onChange={(e) => set('name', e.target.value)} autoFocus />
          <div className="form-grid">
            <TextInput label="الاسم العلمي" value={editing.form.generic_name} onChange={(e) => set('generic_name', e.target.value)} />
            <SelectInput label="الشكل" value={editing.form.form} onChange={(e) => set('form', e.target.value)} options={FORMS.map((v) => ({ value: v, label: v }))} />
            <TextInput label="التركيز" value={editing.form.strength} onChange={(e) => set('strength', e.target.value)} />
            <TextInput label="التصنيف" value={editing.form.category} onChange={(e) => set('category', e.target.value)} />
            <TextInput label="الكمية" type="number" min={0} step={1} value={editing.form.stock} onChange={(e) => set('stock', e.target.value)} />
            <TextInput label="حد الطلب" type="number" min={0} step={1} value={editing.form.min_stock} onChange={(e) => set('min_stock', e.target.value)} />
            <TextInput label="السعر" type="number" min={0} step={0.01} value={editing.form.price} onChange={(e) => set('price', e.target.value)} />
            <TextInput label="تاريخ الصلاحية" type="date" value={editing.form.expiry_date} onChange={(e) => set('expiry_date', e.target.value)} />
          </div>
        </Modal>
      )}
    </>
  );
}
