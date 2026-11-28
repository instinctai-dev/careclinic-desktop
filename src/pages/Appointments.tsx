import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { AlertTriangle, Pencil, Plus, Trash2 } from 'lucide-react';
import type { ListQuery } from '../../shared/types';
import { entity } from '../lib/api';
import { useAuth } from '../lib/auth';
import { addDaysIso, fmtDate, fmtTime, todayIso } from '../lib/format';
import type { Appointment, ApptStatus, Patient } from '../lib/types';
import { Avatar, DataTable, ExportButton, Modal, PatientPicker, SelectInput, StatusPill, TextArea, TextInput, useDoctors, useToast, type Column } from '../ui';

const appts = entity<Appointment>('appointments');
const STATUSES: ApptStatus[] = ['قادم', 'قيد الانتظار', 'تم الكشف', 'ملغي'];
interface Form { patient_id: number | null; patient_name: string; doctor_id: string; date: string; time: string; type: string; status: string; urgent: boolean; reason: string; notes: string }
const blank = (): Form => ({ patient_id: null, patient_name: '', doctor_id: '', date: todayIso(), time: '09:00', type: 'كشف جديد', status: 'قادم', urgent: false, reason: '', notes: '' });
type Scope = 'today' | 'tomorrow' | 'upcoming' | 'all' | 'date';

export default function Appointments() {
  const { hasRole } = useAuth();
  const toast = useToast();
  const doctors = useDoctors();
  const [params, setParams] = useSearchParams();
  const canDelete = hasRole('admin', 'manager');
  const [scope, setScope] = useState<Scope>(() => (params.get('date') ? 'date' : 'today'));
  const [date, setDate] = useState(params.get('date') ?? todayIso());
  const [doctor, setDoctor] = useState('');
  const [status, setStatus] = useState('');
  const [urgent, setUrgent] = useState(params.get('urgent') === '1');
  const [reload, setReload] = useState(0);
  const [editing, setEditing] = useState<{ id?: number; form: Form } | null>(null);
  const [error, setError] = useState('');
  const [taken, setTaken] = useState<string[]>([]);
  const query = useRef<ListQuery>({});

  useEffect(() => {
    const d = params.get('date');
    if (d) { setScope('date'); setDate(d); }
    if (params.get('urgent') === '1') { setUrgent(true); setScope('upcoming'); }
    if (params.get('new')) {
      const f = blank();
      const pid = Number(params.get('patient'));
      setError(''); setEditing({ form: f });
      if (pid) void entity<Patient>('patients').get(pid).then((p) => p && setEditing({ form: { ...f, patient_id: p.id, patient_name: p.name } }));
    }
    if (d || params.get('new') || params.get('urgent') || params.get('patient')) setParams({}, { replace: true });
  }, [params, setParams]);

  const today = todayIso();
  const filters: ListQuery['filters'] = {};
  if (scope === 'today') filters.date = today;
  else if (scope === 'tomorrow') filters.date = addDaysIso(today, 1);
  else if (scope === 'date' && date) filters.date = date;
  else if (scope === 'upcoming') filters.date__gte = today;
  if (doctor) filters.doctor_id = Number(doctor);
  if (status) filters.status = status;
  if (urgent) filters.urgent = 1;

  // Show which times the chosen doctor already has on the chosen day.
  const f0 = editing?.form;
  useEffect(() => {
    if (!f0?.doctor_id || !f0.date) { setTaken([]); return; }
    let alive = true;
    void appts.list({ filters: { doctor_id: Number(f0.doctor_id), date: f0.date }, pageSize: 100, sort: 'time', dir: 'asc' })
      .then((r) => alive && setTaken(r.rows.filter((a) => a.status !== 'ملغي' && a.id !== editing?.id).map((a) => a.time)));
    return () => { alive = false; };
  }, [f0?.doctor_id, f0?.date, editing?.id]);

  const columns: Column<Appointment>[] = [
    { key: 'time', header: 'الوقت', sortable: true, render: (r) => <b>{fmtTime(r.time)}</b> },
    { key: 'date', header: 'التاريخ', sortable: true, render: (r) => fmtDate(r.date) },
    { key: 'patient_name', header: 'اسم المريض', sortable: true, render: (r) => <span className="cell-person"><Avatar name={r.patient_name} size={28} />{r.patient_name}{r.urgent ? <AlertTriangle size={15} color="#e08a00" aria-label="عاجل" /> : null}</span> },
    { key: 'doctor_name', header: 'الطبيب', sortable: true, render: (r) => <span>{r.doctor_name}<small className="muted" style={{ display: 'block' }}>{r.doctor_specialty}</small></span> },
    { key: 'type', header: 'النوع', sortable: true },
    { key: 'status', header: 'الحالة', sortable: true, render: (r) => <StatusPill status={r.status} /> },
    { key: 'reason', header: 'سبب الزيارة', render: (r) => r.reason || '-' }
  ];

  const changeStatus = async (r: Appointment, s: string) => {
    try { await appts.update(r.id, { status: s as ApptStatus }); toast.push('تم تحديث الحالة', 'success'); setReload((n) => n + 1); }
    catch (e) { toast.push((e as Error).message, 'error'); }
  };
  const save = async () => {
    if (!editing) return;
    const f = editing.form;
    if (!f.patient_id) { setError('اختر المريض'); return; }
    if (!f.doctor_id) { setError('اختر الطبيب'); return; }
    const data = { patient_id: f.patient_id, doctor_id: Number(f.doctor_id), date: f.date, time: f.time, type: f.type as Appointment['type'], status: f.status as ApptStatus, urgent: f.urgent ? 1 : 0, reason: f.reason.trim() || null, notes: f.notes.trim() || null };
    try {
      if (editing.id) await appts.update(editing.id, data); else await appts.create(data);
      toast.push('تم حفظ الموعد', 'success'); setEditing(null); setError(''); setReload((n) => n + 1);
    } catch (e) { setError((e as Error).message); }
  };
  const remove = async (r: Appointment) => {
    if (!confirm(`حذف موعد ${r.patient_name}؟ (يمكنك بدلا من ذلك تغيير حالته إلى ملغي)`)) return;
    try { await appts.remove(r.id); toast.push('تم الحذف', 'success'); setReload((n) => n + 1); }
    catch (e) { toast.push((e as Error).message, 'error'); }
  };
  const getExport = async () => ({
    title: 'المواعيد',
    columns: [{ key: 'date', label: 'التاريخ' }, { key: 'time', label: 'الوقت' }, { key: 'patient_name', label: 'المريض' }, { key: 'doctor_name', label: 'الطبيب' }, { key: 'type', label: 'النوع' }, { key: 'status', label: 'الحالة' }, { key: 'reason', label: 'السبب' }],
    rows: await appts.all(query.current)
  });
  const set = <K extends keyof Form>(k: K, v: Form[K]) => setEditing((e) => (e ? { ...e, form: { ...e.form, [k]: v } } : e));
  const scopes: [Scope, string][] = [['today', 'اليوم'], ['tomorrow', 'غدا'], ['upcoming', 'القادمة'], ['all', 'الكل']];

  return (
    <>
      <div className="page-head">
        <div><h1>المواعيد</h1><div className="sub">حجز ومتابعة مواعيد المرضى</div></div>
        <div className="toolbar">
          <ExportButton getData={getExport} />
          <button className="btn primary" onClick={() => { setError(''); setEditing({ form: blank() }); }}><Plus size={16} />حجز موعد</button>
        </div>
      </div>
      <div className="filters">
        <div className="tabs">
          {scopes.map(([k, l]) => <button key={k} className={scope === k ? 'active' : ''} onClick={() => setScope(k)}>{l}</button>)}
        </div>
        <input className="input" type="date" aria-label="تاريخ محدد" value={scope === 'date' ? date : ''} onChange={(e) => { if (e.target.value) { setDate(e.target.value); setScope('date'); } }} />
        <select className="select" aria-label="الطبيب" value={doctor} onChange={(e) => setDoctor(e.target.value)}>
          <option value="">كل الأطباء</option>{doctors.map((d) => <option key={d.id} value={d.id}>{d.name}</option>)}
        </select>
        <select className="select" aria-label="الحالة" value={status} onChange={(e) => setStatus(e.target.value)}>
          <option value="">كل الحالات</option>{STATUSES.map((s) => <option key={s}>{s}</option>)}
        </select>
        <label className="row-gap"><input type="checkbox" checked={urgent} onChange={(e) => setUrgent(e.target.checked)} />العاجلة فقط</label>
      </div>
      <DataTable<Appointment> columns={columns} fetch={appts.list} reloadKey={reload} filters={filters} initialSort="time" initialDir="asc" pageSizes={[10, 25, 50]}
        onQueryChange={(q) => { query.current = q; }}
        rowActions={(r) => (
          <div className="row-gap" style={{ justifyContent: 'flex-end' }}>
            <select className="select" style={{ width: 'auto', padding: '3px 8px' }} aria-label="تغيير الحالة" value={r.status} onChange={(e) => void changeStatus(r, e.target.value)}>
              {STATUSES.map((s) => <option key={s}>{s}</option>)}
            </select>
            <button className="btn sm" aria-label="تعديل" onClick={() => { setError(''); setEditing({ id: r.id, form: { patient_id: r.patient_id, patient_name: r.patient_name, doctor_id: String(r.doctor_id), date: r.date, time: r.time, type: r.type, status: r.status, urgent: !!r.urgent, reason: r.reason ?? '', notes: r.notes ?? '' } }); }}><Pencil size={14} /></button>
            {canDelete && <button className="btn sm danger" aria-label="حذف" onClick={() => void remove(r)}><Trash2 size={14} /></button>}
          </div>
        )} />
      {editing && (
        <Modal title={editing.id ? 'تعديل الموعد' : 'حجز موعد جديد'} onClose={() => setEditing(null)}
          footer={<><button className="btn primary" onClick={() => void save()}>حفظ</button><button className="btn" onClick={() => setEditing(null)}>إلغاء</button></>}>
          {error && <div className="error-box">{error}</div>}
          <PatientPicker value={editing.form.patient_id} name={editing.form.patient_name} onChange={(id, p) => { set('patient_id', id); set('patient_name', p?.name ?? ''); }} />
          <div className="form-grid">
            <SelectInput label="الطبيب *" value={editing.form.doctor_id} onChange={(e) => set('doctor_id', e.target.value)}
              options={[{ value: '', label: 'اختر الطبيب' }, ...doctors.map((d) => ({ value: String(d.id), label: `${d.name} - ${d.specialty}${d.status !== 'متاح' ? ` (${d.status})` : ''}` }))]} />
            <SelectInput label="نوع الزيارة" value={editing.form.type} onChange={(e) => set('type', e.target.value)} options={[{ value: 'كشف جديد', label: 'كشف جديد' }, { value: 'متابعة', label: 'متابعة' }]} />
            <TextInput label="التاريخ *" type="date" value={editing.form.date} onChange={(e) => set('date', e.target.value)} />
            <TextInput label="الوقت *" type="time" step={900} value={editing.form.time} onChange={(e) => set('time', e.target.value)} />
            <SelectInput label="الحالة" value={editing.form.status} onChange={(e) => set('status', e.target.value)} options={STATUSES.map((s) => ({ value: s, label: s }))} />
            <label className="row-gap" style={{ alignSelf: 'center' }}><input type="checkbox" checked={editing.form.urgent} onChange={(e) => set('urgent', e.target.checked)} />مراجعة عاجلة</label>
          </div>
          {taken.length > 0 && <p className="hint">أوقات محجوزة لهذا الطبيب في هذا اليوم: {taken.map(fmtTime).join('، ')}</p>}
          <TextInput label="سبب الزيارة" value={editing.form.reason} onChange={(e) => set('reason', e.target.value)} />
          <TextArea label="ملاحظات" value={editing.form.notes} onChange={(e) => set('notes', e.target.value)} />
        </Modal>
      )}
    </>
  );
}
