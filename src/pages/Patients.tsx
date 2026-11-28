import { useEffect, useRef, useState } from 'react';
import { useNavigate, useSearchParams } from 'react-router-dom';
import { FolderOpen, Pencil, Plus, Trash2, Upload } from 'lucide-react';
import type { ListQuery } from '../../shared/types';
import { call, entity } from '../lib/api';
import { useAuth } from '../lib/auth';
import { ageOf, fmtDate, fmtTime } from '../lib/format';
import type { Appointment, LabTest, MedicalRecord, Patient } from '../lib/types';
import { Avatar, Badge, DataTable, ExportButton, Modal, SelectInput, StatusPill, TextArea, TextInput, useToast, type Column } from '../ui';

const patients = entity<Patient>('patients');
const BLOOD = ['', 'A+', 'A-', 'B+', 'B-', 'AB+', 'AB-', 'O+', 'O-'];
const empty = { name: '', gender: 'ذكر', birth_date: '', phone: '', national_id: '', address: '', blood_type: '', allergies: '', chronic_diseases: '', notes: '' };
type Form = typeof empty;

interface PFile { patient: Patient; appointments: Appointment[]; records: MedicalRecord[]; labs: LabTest[] }

function PatientFile({ id, onClose }: { id: number; onClose: () => void }) {
  const nav = useNavigate();
  const [f, setF] = useState<PFile | null>(null);
  const [tab, setTab] = useState<'appts' | 'records' | 'labs'>('appts');
  useEffect(() => { void call<PFile>('clinic:patientFile', { id }).then(setF); }, [id]);
  if (!f) return <Modal title="ملف المريض" onClose={onClose}><div className="empty">جارٍ التحميل...</div></Modal>;
  const p = f.patient;
  const age = ageOf(p.birth_date);
  return (
    <div className="overlay" onMouseDown={(e) => e.target === e.currentTarget && onClose()}>
      <div className="modal wide" role="dialog" aria-modal="true" aria-label="ملف المريض">
        <div className="modal-head"><h3>ملف المريض</h3><button className="btn ghost sm" onClick={onClose} aria-label="إغلاق">✕</button></div>
        <div className="modal-body">
          <div className="pfile-head">
            <Avatar name={p.name} size={56} />
            <div><h2>{p.name}</h2><span className="muted">{p.gender}{age !== null ? ` · ${age} سنة` : ''}{p.blood_type ? ` · فصيلة ${p.blood_type}` : ''}</span></div>
            <div className="row-gap" style={{ marginInlineStart: 'auto' }}>
              <button className="btn primary" onClick={() => nav(`/appointments?new=1&patient=${p.id}`)}>حجز موعد</button>
              <button className="btn" onClick={() => nav(`/records?new=1&patient=${p.id}`)}>إضافة سجل طبي</button>
            </div>
          </div>
          <div className="info-grid">
            <div><small>الهاتف</small>{p.phone || '-'}</div>
            <div><small>الرقم القومي</small>{p.national_id || '-'}</div>
            <div><small>تاريخ الميلاد</small>{fmtDate(p.birth_date) || '-'}</div>
            <div><small>العنوان</small>{p.address || '-'}</div>
            <div><small>الحساسية</small>{p.allergies || '-'}</div>
            <div><small>الأمراض المزمنة</small>{p.chronic_diseases || '-'}</div>
          </div>
          {p.notes && <p className="hint">ملاحظات: {p.notes}</p>}
          <div className="tabs" style={{ marginBottom: 12 }}>
            <button className={tab === 'appts' ? 'active' : ''} onClick={() => setTab('appts')}>المواعيد ({f.appointments.length})</button>
            <button className={tab === 'records' ? 'active' : ''} onClick={() => setTab('records')}>السجلات الطبية ({f.records.length})</button>
            <button className={tab === 'labs' ? 'active' : ''} onClick={() => setTab('labs')}>التحاليل ({f.labs.length})</button>
          </div>
          {tab === 'appts' && (f.appointments.length === 0 ? <div className="empty">لا توجد مواعيد</div> : (
            <div className="table-wrap"><table className="table compact"><thead><tr><th>التاريخ</th><th>الوقت</th><th>الطبيب</th><th>النوع</th><th>الحالة</th></tr></thead>
              <tbody>{f.appointments.map((a) => <tr key={a.id}><td>{fmtDate(a.date)}</td><td>{fmtTime(a.time)}</td><td>{a.doctor_name}</td><td>{a.type}</td><td><StatusPill status={a.status} /></td></tr>)}</tbody></table></div>
          ))}
          {tab === 'records' && (f.records.length === 0 ? <div className="empty">لا توجد سجلات طبية</div> : f.records.map((r) => (
            <div className="rec-item" key={r.id}>
              <h4><span>{r.diagnosis}</span><span className="muted">{fmtDate(r.date)}</span></h4>
              {r.doctor_name && <p>الطبيب: {r.doctor_name}</p>}
              {r.complaint && <p>الشكوى: {r.complaint}</p>}
              {r.treatment && <p>العلاج: {r.treatment}</p>}
              {r.prescription && <p>الروشتة: {r.prescription}</p>}
              <p>{[r.weight ? `الوزن ${r.weight} كجم` : '', r.blood_pressure ? `الضغط ${r.blood_pressure}` : '', r.temperature ? `الحرارة ${r.temperature}` : ''].filter(Boolean).join(' · ')}</p>
            </div>
          )))}
          {tab === 'labs' && (f.labs.length === 0 ? <div className="empty">لا توجد تحاليل</div> : (
            <div className="table-wrap"><table className="table compact"><thead><tr><th>التاريخ</th><th>التحليل</th><th>الحالة</th><th>النتيجة</th><th>المعدل الطبيعي</th></tr></thead>
              <tbody>{f.labs.map((l) => <tr key={l.id}><td>{fmtDate(l.date)}</td><td>{l.test_name}</td><td><Badge tone={l.status === 'جاهز' ? 'success' : l.status === 'قيد التحليل' ? 'warning' : 'neutral'}>{l.status}</Badge></td><td>{l.result ?? '-'}</td><td>{l.normal_range ?? '-'}</td></tr>)}</tbody></table></div>
          ))}
        </div>
      </div>
    </div>
  );
}

export default function Patients() {
  const { hasRole } = useAuth();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const canWrite = hasRole('admin', 'manager', 'user');
  const canDelete = hasRole('admin', 'manager');
  const canImport = hasRole('admin', 'manager', 'user');
  const [reload, setReload] = useState(0);
  const [editing, setEditing] = useState<{ id?: number; form: Form } | null>(null);
  const [fileId, setFileId] = useState<number | null>(null);
  const [error, setError] = useState('');
  const query = useRef<ListQuery>({});

  // Deep links: ?new=1 opens the form, ?open=ID opens the patient file.
  useEffect(() => {
    if (params.get('new')) { setError(''); setEditing({ form: empty }); }
    const o = Number(params.get('open'));
    if (o) setFileId(o);
    if (params.get('new') || params.get('open')) { const p = new URLSearchParams(params); p.delete('new'); p.delete('open'); setParams(p, { replace: true }); }
  }, [params, setParams]);

  const columns: Column<Patient>[] = [
    { key: 'name', header: 'اسم المريض', sortable: true, render: (r) => <span className="cell-person"><Avatar name={r.name} size={30} />{r.name}</span> },
    { key: 'gender', header: 'الجنس', sortable: true },
    { key: 'birth_date', header: 'العمر', sortable: true, render: (r) => { const a = ageOf(r.birth_date); return a === null ? '-' : `${a} سنة`; } },
    { key: 'phone', header: 'الهاتف', sortable: true, render: (r) => <span dir="ltr">{r.phone ?? '-'}</span> },
    { key: 'blood_type', header: 'فصيلة الدم', sortable: true, render: (r) => r.blood_type ? <Badge tone="danger">{r.blood_type}</Badge> : '-' },
    { key: 'chronic_diseases', header: 'أمراض مزمنة', render: (r) => r.chronic_diseases || '-' },
    { key: 'created_at', header: 'تاريخ التسجيل', sortable: true, render: (r) => fmtDate(r.created_at) }
  ];

  const save = async () => {
    if (!editing) return;
    const f = editing.form;
    const data: Partial<Patient> = {
      name: f.name.trim(), gender: f.gender as Patient['gender'], birth_date: f.birth_date || null, phone: f.phone.trim() || null,
      national_id: f.national_id.trim() || null, address: f.address.trim() || null, blood_type: f.blood_type || null,
      allergies: f.allergies.trim() || null, chronic_diseases: f.chronic_diseases.trim() || null, notes: f.notes.trim() || null
    };
    try {
      if (editing.id) await patients.update(editing.id, data); else await patients.create(data);
      toast.push('تم حفظ بيانات المريض', 'success'); setEditing(null); setError(''); setReload((n) => n + 1);
    } catch (e) { setError((e as Error).message); }
  };
  const remove = async (r: Patient) => {
    if (!confirm(`حذف المريض "${r.name}" وكل مواعيده وسجلاته وتحاليله؟ لا يمكن التراجع.`)) return;
    try { await patients.remove(r.id); toast.push('تم الحذف', 'success'); setReload((n) => n + 1); }
    catch (e) { toast.push((e as Error).message, 'error'); }
  };
  const doImport = async () => {
    try { const r = await patients.import(); if (r) { toast.push(`تم استيراد ${r.imported} مريض`, 'success'); setReload((n) => n + 1); } }
    catch (e) { toast.push((e as Error).message, 'error'); }
  };
  const getExport = async () => ({
    title: 'المرضى',
    columns: [{ key: 'name', label: 'الاسم' }, { key: 'gender', label: 'الجنس' }, { key: 'birth_date', label: 'تاريخ الميلاد' }, { key: 'phone', label: 'الهاتف' },
      { key: 'national_id', label: 'الرقم القومي' }, { key: 'blood_type', label: 'فصيلة الدم' }, { key: 'address', label: 'العنوان' }, { key: 'chronic_diseases', label: 'أمراض مزمنة' }, { key: 'allergies', label: 'الحساسية' }],
    rows: await patients.all(query.current)
  });
  const set = (k: keyof Form, v: string) => setEditing((e) => (e ? { ...e, form: { ...e.form, [k]: v } } : e));

  return (
    <>
      <div className="page-head">
        <div><h1>المرضى</h1><div className="sub">إدارة بيانات المرضى وملفاتهم الطبية</div></div>
        <div className="toolbar">
          <ExportButton getData={getExport} />
          {canImport && <button className="btn" title="ملف JSON أو CSV" onClick={() => void doImport()}><Upload size={16} />استيراد</button>}
          {canWrite && <button className="btn primary" onClick={() => { setError(''); setEditing({ form: empty }); }}><Plus size={16} />إضافة مريض</button>}
        </div>
      </div>
      <DataTable<Patient> columns={columns} fetch={patients.list} reloadKey={reload} initialSearch={params.get('q') ?? ''}
        onQueryChange={(q) => { query.current = q; }}
        rowActions={(r) => (
          <div className="row-gap" style={{ justifyContent: 'flex-end' }}>
            <button className="btn sm" onClick={() => setFileId(r.id)}><FolderOpen size={14} />الملف</button>
            {canWrite && <button className="btn sm" aria-label="تعديل" onClick={() => { setError(''); setEditing({ id: r.id, form: {
              name: r.name, gender: r.gender, birth_date: r.birth_date ?? '', phone: r.phone ?? '', national_id: r.national_id ?? '', address: r.address ?? '',
              blood_type: r.blood_type ?? '', allergies: r.allergies ?? '', chronic_diseases: r.chronic_diseases ?? '', notes: r.notes ?? '' } }); }}><Pencil size={14} /></button>}
            {canDelete && <button className="btn sm danger" aria-label="حذف" onClick={() => void remove(r)}><Trash2 size={14} /></button>}
          </div>
        )} />
      {fileId && <PatientFile id={fileId} onClose={() => setFileId(null)} />}
      {editing && (
        <Modal title={editing.id ? 'تعديل بيانات المريض' : 'إضافة مريض جديد'} onClose={() => setEditing(null)}
          footer={<><button className="btn primary" onClick={() => void save()}>حفظ</button><button className="btn" onClick={() => setEditing(null)}>إلغاء</button></>}>
          {error && <div className="error-box">{error}</div>}
          <TextInput label="اسم المريض *" value={editing.form.name} onChange={(e) => set('name', e.target.value)} autoFocus />
          <div className="form-grid">
            <SelectInput label="الجنس" value={editing.form.gender} onChange={(e) => set('gender', e.target.value)} options={[{ value: 'ذكر', label: 'ذكر' }, { value: 'أنثى', label: 'أنثى' }]} />
            <TextInput label="تاريخ الميلاد" type="date" value={editing.form.birth_date} onChange={(e) => set('birth_date', e.target.value)} />
            <TextInput label="الهاتف" dir="ltr" style={{ textAlign: 'right' }} value={editing.form.phone} onChange={(e) => set('phone', e.target.value)} />
            <TextInput label="الرقم القومي" dir="ltr" style={{ textAlign: 'right' }} maxLength={14} value={editing.form.national_id} onChange={(e) => set('national_id', e.target.value)} />
            <SelectInput label="فصيلة الدم" value={editing.form.blood_type} onChange={(e) => set('blood_type', e.target.value)} options={BLOOD.map((b) => ({ value: b, label: b || 'غير محدد' }))} />
            <TextInput label="العنوان" value={editing.form.address} onChange={(e) => set('address', e.target.value)} />
            <TextInput label="الحساسية" value={editing.form.allergies} onChange={(e) => set('allergies', e.target.value)} />
            <TextInput label="الأمراض المزمنة" value={editing.form.chronic_diseases} onChange={(e) => set('chronic_diseases', e.target.value)} />
          </div>
          <TextArea label="ملاحظات" value={editing.form.notes} onChange={(e) => set('notes', e.target.value)} />
        </Modal>
      )}
    </>
  );
}
