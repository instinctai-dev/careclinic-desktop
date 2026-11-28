import { useEffect, useRef, useState } from 'react';
import { Search, X } from 'lucide-react';
import { entity } from '../lib/api';
import type { ApptStatus, Doctor, Patient } from '../lib/types';
import { Badge, type Tone } from './Badge';
import { Field } from './Form';

export const APPT_TONE: Record<ApptStatus, Tone> = { 'قادم': 'success', 'قيد الانتظار': 'warning', 'تم الكشف': 'info', 'ملغي': 'danger' };
export const StatusPill = ({ status }: { status: ApptStatus }) => <Badge tone={APPT_TONE[status]}>{status}</Badge>;

const PALETTE = ['#2563eb', '#0d9488', '#7c3aed', '#db2777', '#ea580c', '#0891b2', '#4f46e5', '#16a34a'];
export function Avatar({ name, size = 34 }: { name: string; size?: number }) {
  const clean = name.replace(/^د\.\s*/, '').trim();
  const bg = PALETTE[[...clean].reduce((s, c) => s + c.charCodeAt(0), 0) % PALETTE.length];
  return <span className="avatar" style={{ width: size, height: size, background: bg, fontSize: size * 0.42 }}>{clean.slice(0, 1)}</span>;
}

/** All doctors (small list), loaded once per mount. */
export function useDoctors(reload = 0): Doctor[] {
  const [rows, setRows] = useState<Doctor[]>([]);
  useEffect(() => { void entity<Doctor>('doctors').all({ sort: 'name', dir: 'asc' }).then(setRows); }, [reload]);
  return rows;
}

/** Searchable patient selector (works with thousands of patients). */
export function PatientPicker({ value, name, onChange, label = 'المريض', error, disabled }: {
  value: number | null; name?: string; onChange: (id: number | null, p?: Patient) => void; label?: string; error?: string; disabled?: boolean;
}) {
  const [q, setQ] = useState('');
  const [open, setOpen] = useState(false);
  const [res, setRes] = useState<Patient[]>([]);
  const [picked, setPicked] = useState(name ?? '');
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => { setPicked(name ?? ''); }, [name, value]);
  useEffect(() => {
    if (!open) return;
    const h = setTimeout(() => { void entity<Patient>('patients').list({ search: q, pageSize: 8, sort: 'name', dir: 'asc' }).then((r) => setRes(r.rows)); }, 120);
    return () => clearTimeout(h);
  }, [q, open]);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) setOpen(false); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  }, []);
  return (
    <Field label={label} error={error}>
      <div className="menu-wrap" ref={ref}>
        {value && picked ? (
          <div className="input row-gap" style={{ justifyContent: 'space-between' }}>
            <span>{picked}</span>
            {!disabled && <button type="button" className="btn ghost sm icon" aria-label="إلغاء الاختيار" onClick={() => { onChange(null); setPicked(''); }}><X size={14} /></button>}
          </div>
        ) : (
          <input className="input" placeholder="ابحث بالاسم أو رقم الهاتف..." value={q} disabled={disabled}
            onFocus={() => setOpen(true)} onChange={(e) => { setQ(e.target.value); setOpen(true); }} />
        )}
        {open && !value && (
          <div className="search-results" style={{ position: 'absolute' }}>
            {res.length === 0 && <div className="empty" style={{ padding: 12 }}>لا يوجد مرضى مطابقون</div>}
            {res.map((p) => (
              <button type="button" key={p.id} onClick={() => { onChange(p.id, p); setPicked(p.name); setOpen(false); setQ(''); }}>
                <Avatar name={p.name} size={26} />{p.name}<span className="sub">{p.phone ?? ''}</span>
              </button>
            ))}
          </div>
        )}
      </div>
    </Field>
  );
}

export const SearchIcon = Search;
