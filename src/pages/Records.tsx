import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Pencil, Plus, Printer, Trash2 } from 'lucide-react';
import type { ListQuery } from '../../shared/types';
import { call, entity } from '../lib/api';
import { useAuth } from '../lib/auth';
import { fmtDate, todayIso } from '../lib/format';
import type { MedicalRecord, Patient } from '../lib/types';
import { Avatar, DataTable, ExportButton, Modal, PatientPicker, SelectInput, TextArea, TextInput, useDoctors, useToast, type Column } from '../ui';

const records = entity<MedicalRecord>('medical_records');
interface Form { patient_id: number | null; patient_name: string; doctor_id: string; date: string; complaint: string; diagnosis: string; treatment: string; prescription: string; weight: string; blood_pressure: string; temperature: string; next_visit: string }
const blank = (): Form => ({ patient_id: null, patient_name: '', doctor_id: '', date: todayIso(), complaint: '', diagnosis: '', treatment: '', prescription: '', weight: '', blood_pressure: '', temperature: '', next_visit: '' });

export default function Records() {
  const { hasRole } = useAuth();
  const toast = useToast();
  const doctors = useDoctors();
  const [params, setParams] = useSearchParams();
  const canDelete = hasRole('admin', 'manager');
  const [reload, setReload] = useState(0);
  const [editing, setEditing] = useState<{ id?: number; form: Form } | null>(null);
  const [error, setError] = useState('');
  const query = useRef<ListQuery>({});

  useEffect(() => {
    if (params.get('new')) {
      const f = blank(); const pid = Number(params.get('patient'));
      setError(''); setEditing({ form: f });
      if (pid) void entity<Patient>('patients').get(pid).then((p) => p && setEditing({ form: { ...f, patient_id: p.id, patient_name: p.name } }));
      setParams({}, { replace: true });
    }
  }, [params, setParams]);

  const columns: Column<MedicalRecord>[] = [
    { key: 'date', header: 'التاريخ', sortable: true, render: (r) => fmtDate(r.date) },
    { key: 'patient_name', header: 'المريض', sortable: true, render: (r) => <span className="cell-person"><Avatar name={r.patient_name} size={28} />{r.patient_name}</span> },
    { key: 'doctor_name', header: 'الطبيب', sortable: true, render: (r) => r.doctor_name ?? '-' },
    { key: 'diagnosis', header: 'التشخيص', sortable: true },
    { key: 'prescription', header: 'الروشتة', render: (r) => <span title={r.prescription ?? ''}>{(r.prescription ?? '-').split('\n')[0].slice(0, 40)}</span> },
    { key: 'next_visit', header: 'الزيارة القادمة', render: (r) => fmtDate(r.next_visit) || '-' }
  ];

  const save = async () => {
    if (!editing) return;
    const f = editing.form;
    if (!f.patient_id) { setError('اختر المريض'); return; }
    const data = {
      patient_id: f.patient_id, doctor_id: f.doctor_id ? Number(f.doctor_id) : null, date: f.date, complaint: f.complaint.trim() || null, diagnosis: f.diagnosis.trim(),
      treatment: f.treatment.trim() || null, prescription: f.prescription.trim() || null, weight: f.weight ? Number(f.weight) : null,
      blood_pressure: f.blood_pressure.trim() || null, temperature: f.temperature ? Number(f.temperature) : null, next_visit: f.next_visit || null
    };
    try {
      if (editing.id) await records.update(editing.id, data); else await records.create(data);
      toast.push('تم حفظ السجل الطبي', 'success'); setEditing(null); setError(''); setReload((n) => n + 1);
    } catch (e) { setError((e as Error).message); }
  };
  const remove = async (r: MedicalRecord) => {
    if (!confirm('حذف هذا السجل الطبي؟ لا يمكن التراجع.')) return;
    try { await records.remove(r.id); toast.push('تم الحذف', 'success'); setReload((n) => n + 1); }
    catch (e) { toast.push((e as Error).message, 'error'); }
  };
  const printRx = async (r: MedicalRecord) => {
    try {
      const s = await call<Record<string, string>>('settings:get');
      const lines = (r.prescription ?? '').split('\n').map((l) => l.trim()).filter(Boolean).map((label) => ({ label }));
      if (lines.length === 0) { toast.push('لا توجد روشتة للطباعة في هذا السجل', 'error'); return; }
      await call('print:receipt', { title: s.clinicName || 'CareClinic', subtitle: `روشتة - ${r.patient_name} - ${fmtDate(r.date)}${r.doctor_name ? ` - ${r.doctor_name}` : ''}`, lines, footer: r.next_visit ? `الزيارة القادمة: ${fmtDate(r.next_visit)}` : '', rtl: true });
    } catch (e) { toast.push((e as Error).message, 'error'); }
  };
  const getExport = async () => ({
    title: 'السجلات الطبية',
    columns: [{ key: 'date', label: 'التاريخ' }, { key: 'patient_name', label: 'المريض' }, { key: 'doctor_name', label: 'الطبيب' }, { key: 'complaint', label: 'الشكوى' }, { key: 'diagnosis', label: 'التشخيص' }, { key: 'treatment', label: 'العلاج' }, { key: 'prescription', label: 'الروشتة' }, { key: 'next_visit', label: 'الزيارة القادمة' }],
    rows: await records.all(query.current)
  });
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setEditing((e) => (e ? { ...e, form: { ...e.form, [k]: v } } : e));

  return (
    <>
      <div className="page-head">
        <div><h1>السجلات الطبية</h1><div className="sub">التشخيص والعلاج والروشتات لكل مريض</div></div>
        <div className="toolbar">
          <ExportButton getData={getExport} />
          <button className="btn primary" onClick={() => { setError(''); setEditing({ form: blank() }); }}><Plus size={16} />إضافة سجل</button>
        </div>
      </div>
      <DataTable<MedicalRecord> columns={columns} fetch={records.list} reloadKey={reload} initialSort="date" initialDir="desc" initialSearch={params.get('q') ?? ''}
        onQueryChange={(q) => { query.current = q; }}
        rowActions={(r) => (
          <div className="row-gap" style={{ justifyContent: 'flex-end' }}>
            <button className="btn sm" title="طباعة الروشتة" aria-label="طباعة الروشتة" onClick={() => void printRx(r)}><Printer size={14} /></button>
            <button className="btn sm" aria-label="تعديل" onClick={() => { setError(''); setEditing({ id: r.id, form: { patient_id: r.patient_id, patient_name: r.patient_name, doctor_id: r.doctor_id ? String(r.doctor_id) : '', date: r.date, complaint: r.complaint ?? '', diagnosis: r.diagnosis, treatment: r.treatment ?? '', prescription: r.prescription ?? '', weight: r.weight?.toString() ?? '', blood_pressure: r.blood_pressure ?? '', temperature: r.temperature?.toString() ?? '', next_visit: r.next_visit ?? '' } }); }}><Pencil size={14} /></button>
            {canDelete && <button className="btn sm danger" aria-label="حذف" onClick={() => void remove(r)}><Trash2 size={14} /></button>}
          </div>
        )} />
      {editing && (
        <Modal title={editing.id ? 'تعديل السجل الطبي' : 'سجل طبي جديد'} onClose={() => setEditing(null)}
          footer={<><button className="btn primary" onClick={() => void save()}>حفظ</button><button className="btn" onClick={() => setEditing(null)}>إلغاء</button></>}>
          {error && <div className="error-box">{error}</div>}
          <PatientPicker value={editing.form.patient_id} name={editing.form.patient_name} onChange={(id, p) => { set('patient_id', id); set('patient_name', p?.name ?? ''); }} />
          <div className="form-grid">
            <SelectInput label="الطبيب" value={editing.form.doctor_id} onChange={(e) => set('doctor_id', e.target.value)} options={[{ value: '', label: 'بدون طبيب' }, ...doctors.map((d) => ({ value: String(d.id), label: `${d.name} - ${d.specialty}` }))]} />
            <TextInput label="التاريخ *" type="date" value={editing.form.date} onChange={(e) => set('date', e.target.value)} />
            <TextInput label="الوزن (كجم)" type="number" min="1" max="400" step="0.1" value={editing.form.weight} onChange={(e) => set('weight', e.target.value)} />
            <TextInput label="ضغط الدم (مثال 120/80)" dir="ltr" style={{ textAlign: 'right' }} value={editing.form.blood_pressure} onChange={(e) => set('blood_pressure', e.target.value)} />
            <TextInput label="درجة الحرارة" type="number" min="30" max="45" step="0.1" value={editing.form.temperature} onChange={(e) => set('temperature', e.target.value)} />
            <TextInput label="الزيارة القادمة" type="date" value={editing.form.next_visit} onChange={(e) => set('next_visit', e.target.value)} />
          </div>
          <TextInput label="الشكوى" value={editing.form.complaint} onChange={(e) => set('complaint', e.target.value)} />
          <TextInput label="التشخيص *" value={editing.form.diagnosis} onChange={(e) => set('diagnosis', e.target.value)} />
          <TextArea label="العلاج" value={editing.form.treatment} onChange={(e) => set('treatment', e.target.value)} />
          <TextArea label="الروشتة (كل دواء في سطر)" rows={4} value={editing.form.prescription} onChange={(e) => set('prescription', e.target.value)} />
        </Modal>
      )}
    </>
  );
}
