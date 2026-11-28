import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import type { ListQuery } from '../../shared/types';
import { entity } from '../lib/api';
import { useAuth } from '../lib/auth';
import { fmtMoney } from '../lib/format';
import type { Doctor } from '../lib/types';
import { Avatar, Badge, DataTable, ExportButton, Modal, SelectInput, TextInput, useToast, type Column } from '../ui';

const doctors = entity<Doctor>('doctors');
const SPECIALTIES = ['باطنة', 'أطفال', 'جلدية', 'نساء وتوليد', 'عظام', 'أسنان', 'عيون', 'أنف وأذن وحنجرة', 'قلب', 'مخ وأعصاب', 'مسالك بولية'];
const STATUSES: Doctor['status'][] = ['متاح', 'في إجازة', 'غير متاح'];
const TONE: Record<Doctor['status'], 'success' | 'warning' | 'danger'> = { 'متاح': 'success', 'في إجازة': 'warning', 'غير متاح': 'danger' };
const empty = { name: '', specialty: '', phone: '', email: '', room: '', fee: '0', status: 'متاح' as Doctor['status'] };
type Form = typeof empty;

export default function Doctors() {
  const { hasRole } = useAuth();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const canWrite = hasRole('admin', 'manager');
  const canDelete = hasRole('admin');
  const [reload, setReload] = useState(0);
  const [editing, setEditing] = useState<{ id?: number; form: Form } | null>(null);
  const [error, setError] = useState('');
  const query = useRef<ListQuery>({});

  useEffect(() => {
    if (params.get('new')) { setError(''); setEditing({ form: empty }); }
    if (params.get('new')) { const p = new URLSearchParams(params); p.delete('new'); setParams(p, { replace: true }); }
  }, [params, setParams]);

  const columns: Column<Doctor>[] = [
    { key: 'name', header: 'اسم الطبيب', sortable: true, render: (r) => <span className="cell-person"><Avatar name={r.name} size={30} />{r.name}</span> },
    { key: 'specialty', header: 'التخصص', sortable: true },
    { key: 'phone', header: 'الهاتف', render: (r) => <span dir="ltr">{r.phone ?? '-'}</span> },
    { key: 'email', header: 'البريد الإلكتروني', render: (r) => <span dir="ltr">{r.email ?? '-'}</span> },
    { key: 'room', header: 'العيادة', sortable: true, render: (r) => r.room || '-' },
    { key: 'fee', header: 'سعر الكشف', sortable: true, render: (r) => fmtMoney(r.fee) },
    { key: 'status', header: 'الحالة', sortable: true, render: (r) => <Badge tone={TONE[r.status]}>{r.status}</Badge> }
  ];

  const save = async () => {
    if (!editing) return;
    const f = editing.form;
    const data: Partial<Doctor> = {
      name: f.name.trim(), specialty: f.specialty.trim(), phone: f.phone.trim() || null, email: f.email.trim() || null,
      room: f.room.trim() || null, fee: f.fee === '' ? 0 : Number(f.fee), status: f.status
    };
    try {
      if (editing.id) await doctors.update(editing.id, data); else await doctors.create(data);
      toast.push('تم حفظ بيانات الطبيب', 'success'); setEditing(null); setError(''); setReload((n) => n + 1);
    } catch (e) { setError((e as Error).message); }
  };
  const remove = async (r: Doctor) => {
    if (!confirm(`حذف الطبيب "${r.name}"؟ لا يمكن التراجع.`)) return;
    try { await doctors.remove(r.id); toast.push('تم الحذف', 'success'); setReload((n) => n + 1); }
    catch (e) { toast.push((e as Error).message, 'error'); }
  };
  const getExport = async () => ({
    title: 'الأطباء',
    columns: [{ key: 'name', label: 'الاسم' }, { key: 'specialty', label: 'التخصص' }, { key: 'phone', label: 'الهاتف' }, { key: 'email', label: 'البريد الإلكتروني' },
      { key: 'room', label: 'العيادة' }, { key: 'fee', label: 'سعر الكشف' }, { key: 'status', label: 'الحالة' }],
    rows: await doctors.all(query.current)
  });
  const set = (k: keyof Form, v: string) => setEditing((e) => (e ? { ...e, form: { ...e.form, [k]: v } } : e));

  return (
    <>
      <div className="page-head">
        <div><h1>الأطباء</h1><div className="sub">إدارة بيانات الأطباء وتخصصاتهم</div></div>
        <div className="toolbar">
          <ExportButton getData={getExport} />
          {canWrite && <button className="btn primary" onClick={() => { setError(''); setEditing({ form: empty }); }}><Plus size={16} />إضافة طبيب</button>}
        </div>
      </div>
      <DataTable<Doctor> columns={columns} fetch={doctors.list} reloadKey={reload} initialSearch={params.get('q') ?? ''}
        onQueryChange={(q) => { query.current = q; }}
        rowActions={(r) => (
          <div className="row-gap" style={{ justifyContent: 'flex-end' }}>
            {canWrite && <button className="btn sm" aria-label="تعديل" onClick={() => { setError(''); setEditing({ id: r.id, form: {
              name: r.name, specialty: r.specialty, phone: r.phone ?? '', email: r.email ?? '', room: r.room ?? '', fee: String(r.fee), status: r.status } }); }}><Pencil size={14} /></button>}
            {canDelete && <button className="btn sm danger" aria-label="حذف" onClick={() => void remove(r)}><Trash2 size={14} /></button>}
          </div>
        )} />
      {editing && (
        <Modal title={editing.id ? 'تعديل بيانات الطبيب' : 'إضافة طبيب جديد'} onClose={() => setEditing(null)}
          footer={<><button className="btn primary" onClick={() => void save()}>حفظ</button><button className="btn" onClick={() => setEditing(null)}>إلغاء</button></>}>
          {error && <div className="error-box">{error}</div>}
          <TextInput label="اسم الطبيب *" value={editing.form.name} onChange={(e) => set('name', e.target.value)} autoFocus />
          <div className="form-grid">
            <TextInput label="التخصص *" list="doctor-specialties" value={editing.form.specialty} onChange={(e) => set('specialty', e.target.value)} />
            <TextInput label="الهاتف" dir="ltr" style={{ textAlign: 'right' }} value={editing.form.phone} onChange={(e) => set('phone', e.target.value)} />
            <TextInput label="البريد الإلكتروني" dir="ltr" style={{ textAlign: 'right' }} type="email" value={editing.form.email} onChange={(e) => set('email', e.target.value)} />
            <TextInput label="العيادة" value={editing.form.room} onChange={(e) => set('room', e.target.value)} />
            <TextInput label="سعر الكشف" type="number" min={0} step="0.01" value={editing.form.fee} onChange={(e) => set('fee', e.target.value)} />
            <SelectInput label="الحالة" value={editing.form.status} onChange={(e) => set('status', e.target.value)} options={STATUSES.map((s) => ({ value: s, label: s }))} />
          </div>
          <datalist id="doctor-specialties">{SPECIALTIES.map((s) => <option key={s} value={s} />)}</datalist>
        </Modal>
      )}
    </>
  );
}
