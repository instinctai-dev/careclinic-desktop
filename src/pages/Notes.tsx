import { useEffect, useRef, useState } from 'react';
import { useSearchParams } from 'react-router-dom';
import { Pencil, Plus, StickyNote, Trash2 } from 'lucide-react';
import type { ListQuery } from '../../shared/types';
import { entity } from '../lib/api';
import { useAuth } from '../lib/auth';
import { fmtDate, todayIso } from '../lib/format';
import type { Note } from '../lib/types';
import { Badge, Modal, PatientPicker, SelectInput, TextArea, TextInput, useToast, type Tone } from '../ui';

const notes = entity<Note>('notes');

const PRIORITY_TONE: Record<Note['priority'], Tone> = { 'عادية': 'neutral', 'مهمة': 'warning', 'عاجلة': 'danger' };
const PRIORITIES: { value: Note['priority']; label: string }[] = [
  { value: 'عادية', label: 'عادية' },
  { value: 'مهمة', label: 'مهمة' },
  { value: 'عاجلة', label: 'عاجلة' }
];

interface Form { title: string; body: string; date: string; priority: Note['priority']; patient_id: number | null; patient_name: string }
const empty = (): Form => ({ title: '', body: '', date: todayIso(), priority: 'عادية', patient_id: null, patient_name: '' });
type Tab = 'all' | 'open' | 'done';

export default function Notes() {
  const { hasRole } = useAuth();
  const toast = useToast();
  const [params, setParams] = useSearchParams();
  const canWrite = hasRole('admin', 'manager', 'user');
  const canDelete = hasRole('admin', 'manager');
  const [rows, setRows] = useState<Note[]>([]);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(true);
  const [search, setSearch] = useState(params.get('q') ?? '');
  const [tab, setTab] = useState<Tab>('all');
  const [reload, setReload] = useState(0);
  const [listError, setListError] = useState('');
  const [error, setError] = useState('');
  const [editing, setEditing] = useState<{ id?: number; form: Form } | null>(null);
  const seq = useRef(0);

  useEffect(() => {
    if (!params.get('new')) return;
    setError('');
    setEditing({ form: empty() });
    const p = new URLSearchParams(params);
    p.delete('new');
    setParams(p, { replace: true });
  }, [params, setParams]);

  useEffect(() => {
    const id = ++seq.current;
    const filters: ListQuery['filters'] = tab === 'open' ? { done: 0 } : tab === 'done' ? { done: 1 } : undefined;
    setLoading(true);
    const h = setTimeout(() => {
      notes.list({ search, sort: 'date', dir: 'desc', pageSize: 200, filters })
        .then((r) => {
          if (id !== seq.current) return;
          setRows(r.rows);
          setTotal(r.total);
          setListError('');
        })
        .catch((e) => { if (id === seq.current) setListError((e as Error).message); })
        .finally(() => { if (id === seq.current) setLoading(false); });
    }, 150);
    return () => clearTimeout(h);
  }, [search, tab, reload]);

  const set = <K extends keyof Form,>(k: K, v: Form[K]) => setEditing((e) => (e ? { ...e, form: { ...e.form, [k]: v } } : e));

  const openNew = () => { setError(''); setEditing({ form: empty() }); };
  const openEdit = (n: Note) => {
    setError('');
    setEditing({ id: n.id, form: { title: n.title, body: n.body ?? '', date: n.date, priority: n.priority, patient_id: n.patient_id, patient_name: n.patient_name ?? '' } });
  };

  const save = async () => {
    if (!editing) return;
    const f = editing.form;
    const data: Partial<Note> = {
      title: f.title.trim(),
      body: f.body.trim() || null,
      date: f.date,
      priority: f.priority,
      patient_id: f.patient_id
    };
    try {
      if (editing.id) await notes.update(editing.id, data);
      else await notes.create({ ...data, done: 0 });
      toast.push('تم حفظ الملاحظة', 'success');
      setEditing(null);
      setError('');
      setReload((n) => n + 1);
    } catch (e) { setError((e as Error).message); }
  };

  const toggle = async (n: Note) => {
    try {
      await notes.update(n.id, { done: n.done ? 0 : 1 });
      setReload((v) => v + 1);
    } catch (e) { toast.push((e as Error).message, 'error'); }
  };

  const remove = async (n: Note) => {
    if (!confirm(`حذف الملاحظة "${n.title}"؟ لا يمكن التراجع.`)) return;
    try { await notes.remove(n.id); toast.push('تم الحذف', 'success'); setReload((v) => v + 1); }
    catch (e) { toast.push((e as Error).message, 'error'); }
  };

  const emptyText = search
    ? 'لا توجد ملاحظات مطابقة لبحثك'
    : tab === 'open' ? 'لا توجد ملاحظات قيد التنفيذ' : tab === 'done' ? 'لا توجد ملاحظات منتهية' : 'لا توجد ملاحظات بعد';
  const emptyHint = search
    ? 'جرّب كلمة بحث أخرى'
    : tab === 'open' ? 'كل المهام منجزة، أحسنت!' : tab === 'done' ? 'ستظهر هنا الملاحظات التي تم إنجازها' : 'ابدأ بإضافة ملاحظة جديدة للعيادة';

  return (
    <>
      <div className="page-head">
        <div><h1>الملاحظات الطبية</h1><div className="sub">ملاحظات ومهام العيادة اليومية</div></div>
      </div>

      <div className="toolbar" style={{ marginBottom: 12 }}>
        <input className="input" style={{ maxWidth: 280 }} placeholder="بحث في الملاحظات..." value={search}
          onChange={(e) => setSearch(e.target.value)} />
        <div className="tabs">
          <button className={tab === 'all' ? 'active' : ''} onClick={() => setTab('all')}>الكل</button>
          <button className={tab === 'open' ? 'active' : ''} onClick={() => setTab('open')}>قيد التنفيذ</button>
          <button className={tab === 'done' ? 'active' : ''} onClick={() => setTab('done')}>منتهية</button>
        </div>
        {canWrite && <button className="btn primary" style={{ marginInlineStart: 'auto' }} onClick={openNew}><Plus size={16} />ملاحظة جديدة</button>}
      </div>

      <div className="sub" style={{ marginBottom: 12 }}>{loading ? 'جارٍ التحميل...' : `${total} ملاحظة`}</div>

      {listError && <div className="error-box">{listError}</div>}

      {!loading && rows.length === 0 ? (
        <div className="notes-empty">
          <StickyNote size={32} />
          <b>{emptyText}</b>
          <small>{emptyHint}</small>
        </div>
      ) : (
        <div className="note-cards">
          {rows.map((n) => (
            <div key={n.id} className={`note-card p-${n.priority}${n.done ? ' done' : ''}`}>
              <div className="row-gap" style={{ justifyContent: 'space-between', alignItems: 'flex-start' }}>
                <input type="checkbox" checked={!!n.done} onChange={() => void toggle(n)} aria-label="تم" />
                <div className="row-gap">
                  {canWrite && <button className="btn ghost sm icon" aria-label="تعديل" onClick={() => openEdit(n)}><Pencil size={14} /></button>}
                  {canDelete && <button className="btn ghost sm icon danger" aria-label="حذف" onClick={() => void remove(n)}><Trash2 size={14} /></button>}
                </div>
              </div>
              <h4>{n.title}</h4>
              {n.body && <p>{n.body}</p>}
              <div className="meta">
                <span>{fmtDate(n.date)}</span>
                {n.patient_name && <span>· {n.patient_name}</span>}
                <span style={{ marginInlineStart: 'auto' }}><Badge tone={PRIORITY_TONE[n.priority]}>{n.priority}</Badge></span>
              </div>
            </div>
          ))}
        </div>
      )}

      {editing && (
        <Modal title={editing.id ? 'تعديل الملاحظة' : 'ملاحظة جديدة'} onClose={() => setEditing(null)}
          footer={<><button className="btn primary" onClick={() => void save()}>حفظ</button><button className="btn" onClick={() => setEditing(null)}>إلغاء</button></>}>
          {error && <div className="error-box">{error}</div>}
          <TextInput label="العنوان *" value={editing.form.title} onChange={(e) => set('title', e.target.value)} autoFocus />
          <TextArea label="النص" rows={4} value={editing.form.body} onChange={(e) => set('body', e.target.value)} />
          <div className="form-grid">
            <TextInput label="التاريخ" type="date" value={editing.form.date} onChange={(e) => set('date', e.target.value)} />
            <SelectInput label="الأولوية" value={editing.form.priority} onChange={(e) => set('priority', e.target.value as Note['priority'])} options={PRIORITIES} />
          </div>
          <PatientPicker value={editing.form.patient_id} name={editing.form.patient_name}
            onChange={(id, p) => setEditing((e) => (e ? { ...e, form: { ...e.form, patient_id: id, patient_name: id ? (p?.name ?? e.form.patient_name) : '' } } : e))} />
        </Modal>
      )}
    </>
  );
}
