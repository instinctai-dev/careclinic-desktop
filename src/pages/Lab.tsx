import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Pencil, Plus, Trash2 } from 'lucide-react';
import type { ListQuery } from '../../shared/types';
import { entity } from '../lib/api';
import { useAuth } from '../lib/auth';
import { fmtDate, fmtMoney, todayIso } from '../lib/format';
import type { LabTest, Patient } from '../lib/types';
import { Avatar, Badge, DataTable, ExportButton, Modal, PatientPicker, SelectInput, TextArea, TextInput, useDoctors, useToast, type Column } from '../ui';

const labs = entity<LabTest>('lab_tests');
const TEST_NAMES = ['صورة دم كاملة', 'سكر صائم', 'سكر تراكمي', 'وظائف كبد', 'وظائف كلى', 'دهون', 'TSH', 'فيتامين د', 'تحليل بول', 'CRP'];
const STATUSES: LabTest['status'][] = ['مطلوب', 'قيد التحليل', 'جاهز'];
const empty = (): Form => ({ patient_id: null, patient_name: '', doctor_id: '', test_name: '', category: '', date: todayIso(), status: 'مطلوب', result: '', normal_range: '', price: '' });
type Form = { patient_id: number | null; patient_name: string; doctor_id: string; test_name: string; category: string; date: string; status: string; result: string; normal_range: string; price: string };

export default function Lab() {
  const { hasRole } = useAuth();
  const toast = useToast();
  const doctors = useDoctors();
  const [params, setParams] = useSearchParams();
  const canWrite = hasRole('admin', 'manager', 'user');
  const canDelete = hasRole('admin', 'manager');
  const [reload, setReload] = useState(0);
  const [editing, setEditing] = useState<{ id?: number; form: Form } | null>(null);
  const [status, setStatus] = useState('');
  const [error, setError] = useState('');
  const query = useRef<ListQuery>({});

  // Deep links: ?new=1 opens the form, ?patient=ID preselects the patient.
  useEffect(() => {
    if (params.get('new')) { setError(''); setEditing({ form: empty() }); }
    const pid = Number(params.get('patient'));
    if (pid) {
      void entity<Patient>('patients').get(pid).then((p) => {
        if (p) { setError(''); setEditing({ form: { ...empty(), patient_id: p.id, patient_name: p.name } }); }
      });
    }
    if (params.get('new') || params.get('patient')) {
      const p = new URLSearchParams(params); p.delete('new'); p.delete('patient'); setParams(p, { replace: true });
    }
  }, [params, setParams]);

  const columns: Column<LabTest>[] = [
    { key: 'date', header: 'التاريخ', sortable: true, render: (r) => fmtDate(r.date) },
    { key: 'patient_name', header: 'المريض', sortable: true, render: (r) => <span className="cell-person"><Avatar name={r.patient_name} size={30} />{r.patient_name}</span> },
    { key: 'test_name', header: 'التحليل', sortable: true },
    { key: 'category', header: 'التصنيف', render: (r) => r.category || '-' },
    { key: 'doctor_name', header: 'الطبيب', render: (r) => r.doctor_name || '-' },
    { key: 'status', header: 'الحالة', sortable: true, render: (r) => <Badge tone={r.status === 'جاهز' ? 'success' : r.status === 'قيد التحليل' ? 'warning' : 'neutral'}>{r.status}</Badge> },
    { key: 'result', header: 'النتيجة', render: (r) => r.result || '-' },
    { key: 'price', header: 'السعر', sortable: true, render: (r) => fmtMoney(r.price) }
  ];

  const save = async () => {
    if (!editing) return;
    const f = editing.form;
    const data: Partial<LabTest> = {
      patient_id: f.patient_id ?? undefined,
      doctor_id: f.doctor_id ? Number(f.doctor_id) : null,
      test_name: f.test_name.trim(),
      category: f.category.trim() || null,
      date: f.date || todayIso(),
      status: f.status as LabTest['status'],
      result: f.result.trim() || null,
      normal_range: f.normal_range.trim() || null,
      price: f.price.trim() === '' ? 0 : Number(f.price)
    };
    try {
      if (editing.id) await labs.update(editing.id, data); else await labs.create(data);
      toast.push('تم حفظ بيانات التحليل', 'success'); setEditing(null); setError(''); setReload((n) => n + 1);
    } catch (e) { setError((e as Error).message); }
  };
  const remove = async (r: LabTest) => {
    if (!confirm(`حذف تحليل "${r.test_name}" للمريض "${r.patient_name}"؟ لا يمكن التراجع.`)) return;
    try { await labs.remove(r.id); toast.push('تم الحذف', 'success'); setReload((n) => n + 1); }
    catch (e) { toast.push((e as Error).message, 'error'); }
  };
  const getExport = async () => ({
    title: 'المختبر',
    columns: [{ key: 'date', label: 'التاريخ' }, { key: 'patient_name', label: 'المريض' }, { key: 'test_name', label: 'التحليل' },
      { key: 'category', label: 'التصنيف' }, { key: 'doctor_name', label: 'الطبيب' }, { key: 'status', label: 'الحالة' },
      { key: 'result', label: 'النتيجة' }, { key: 'normal_range', label: 'المعدل الطبيعي' }, { key: 'price', label: 'السعر' }],
    rows: await labs.all(query.current)
  });
  const set = (k: keyof Form, v: string) => setEditing((e) => (e ? { ...e, form: { ...e.form, [k]: v } } : e));
  const setPatient = (id: number | null, p?: Patient) => setEditing((e) => (e ? { ...e, form: { ...e.form, patient_id: id, patient_name: id ? (p?.name ?? e.form.patient_name) : '' } } : e));

  return (
    <>
      <div className="page-head">
        <div><h1>المختبر</h1><div className="sub">طلبات التحاليل ونتائجها</div></div>
        <div className="toolbar">
          <ExportButton getData={getExport} />
          {canWrite && <button className="btn primary" onClick={() => { setError(''); setEditing({ form: empty() }); }}><Plus size={16} />إضافة تحليل</button>}
        </div>
      </div>
      <div className="filters">
        <select className="select" value={status} onChange={(e) => setStatus(e.target.value)} aria-label="الحالة">
          <option value="">الكل</option>
          {STATUSES.map((s) => <option key={s} value={s}>{s}</option>)}
        </select>
      </div>
      <DataTable<LabTest> columns={columns} fetch={labs.list} reloadKey={reload} initialSearch={params.get('q') ?? ''}
        filters={status ? { status } : undefined}
        onQueryChange={(q) => { query.current = q; }}
        rowActions={(r) => (
          <div className="row-gap" style={{ justifyContent: 'flex-end' }}>
            {canWrite && <button className="btn sm" aria-label="تعديل" onClick={() => { setError(''); setEditing({ id: r.id, form: {
              patient_id: r.patient_id, patient_name: r.patient_name, doctor_id: r.doctor_id ? String(r.doctor_id) : '', test_name: r.test_name,
              category: r.category ?? '', date: r.date, status: r.status, result: r.result ?? '', normal_range: r.normal_range ?? '', price: String(r.price) } }); }}><Pencil size={14} /></button>}
            {canDelete && <button className="btn sm danger" aria-label="حذف" onClick={() => void remove(r)}><Trash2 size={14} /></button>}
          </div>
        )} />
      {editing && (
        <Modal title={editing.id ? 'تعديل طلب التحليل' : 'إضافة تحليل جديد'} onClose={() => setEditing(null)}
          footer={<><button className="btn primary" onClick={() => void save()}>حفظ</button><button className="btn" onClick={() => setEditing(null)}>إلغاء</button></>}>
          {error && <div className="error-box">{error}</div>}
          <PatientPicker label="المريض *" value={editing.form.patient_id} name={editing.form.patient_name} onChange={setPatient} />
          <div className="form-grid">
            <TextInput label="اسم التحليل *" list="lab-test-names" value={editing.form.test_name} onChange={(e) => set('test_name', e.target.value)} autoFocus />
            <TextInput label="التصنيف" value={editing.form.category} onChange={(e) => set('category', e.target.value)} />
            <SelectInput label="الطبيب" value={editing.form.doctor_id} onChange={(e) => set('doctor_id', e.target.value)}
              options={[{ value: '', label: 'بدون طبيب' }, ...doctors.map((d) => ({ value: String(d.id), label: d.name }))]} />
            <TextInput label="التاريخ" type="date" value={editing.form.date} onChange={(e) => set('date', e.target.value)} />
            <SelectInput label="الحالة" value={editing.form.status} onChange={(e) => set('status', e.target.value)}
              options={STATUSES.map((s) => ({ value: s, label: s }))} />
            <TextInput label="السعر" type="number" min="0" step="0.01" value={editing.form.price} onChange={(e) => set('price', e.target.value)} />
          </div>
          <datalist id="lab-test-names">{TEST_NAMES.map((n) => <option key={n} value={n} />)}</datalist>
          <TextArea label="النتيجة" value={editing.form.result} onChange={(e) => set('result', e.target.value)} />
          <TextInput label="المعدل الطبيعي" value={editing.form.normal_range} onChange={(e) => set('normal_range', e.target.value)} />
        </Modal>
      )}
    </>
  );
}
