import type Database from 'better-sqlite3';
import type { Role } from '../shared/types';
import type { RepoConfig } from './db/repository';

export interface EntityDef extends RepoConfig {
  /** Roles allowed per action. Anything missing is denied. */
  access: { read: Role[]; write: Role[]; delete: Role[] };
}

type Data = Record<string, unknown>;
const need = (v: unknown, label: string) => {
  if (v === undefined || v === null || (typeof v === 'string' && !v.trim())) throw new Error(`${label} مطلوب`);
};
const isDate = (v: unknown) => typeof v === 'string' && /^\d{4}-\d{2}-\d{2}$/.test(v) && !isNaN(new Date(v + 'T00:00:00').getTime());
const isTime = (v: unknown) => typeof v === 'string' && /^([01]\d|2[0-3]):[0-5]\d$/.test(v);
const blank = (v: unknown) => v === undefined || v === null || v === '';
const num = (v: unknown, label: string, min: number, max = Number.MAX_SAFE_INTEGER, int = false) => {
  if (blank(v)) return;
  const n = Number(v);
  if (!Number.isFinite(n) || n < min || n > max || (int && !Number.isInteger(n))) throw new Error(`${label} غير صحيح`);
};
const phone = (v: unknown) => {
  if (!blank(v) && !/^[0-9+\-\s()]{7,18}$/.test(String(v))) throw new Error('رقم الهاتف غير صحيح');
};
const exists = (db: Database.Database, table: string, id: unknown, label: string) => {
  if (!db.prepare(`SELECT 1 FROM ${table} WHERE id = ?`).get(id)) throw new Error(`${label} غير موجود`);
};

const all: Role[] = ['admin', 'manager', 'user'];
const staff: Role[] = ['admin', 'manager'];
const rw = { read: all, write: all, delete: staff };
const NON_MEDICAL_RW = { read: all, write: staff, delete: ['admin'] as Role[] };

/**
 * Entity registry. Every table the renderer may touch through the generic db:* IPC channels
 * is registered here (columns, search, sort, validation, per-role access).
 */
export const entities: Record<string, EntityDef> = {
  doctors: {
    table: 'doctors',
    columns: ['name', 'specialty', 'phone', 'email', 'room', 'fee', 'status'],
    searchable: ['name', 'specialty', 'phone', 'room'],
    sortable: ['name', 'specialty', 'fee', 'status', 'room'],
    access: NON_MEDICAL_RW,
    validate(d: Data, mode) {
      if (mode === 'create' || 'name' in d) need(d.name, 'اسم الطبيب');
      if (mode === 'create' || 'specialty' in d) need(d.specialty, 'التخصص');
      phone(d.phone);
      if (!blank(d.email) && !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(String(d.email))) throw new Error('البريد الإلكتروني غير صحيح');
      num(d.fee, 'سعر الكشف', 0);
    }
  },
  patients: {
    table: 'patients',
    columns: ['name', 'gender', 'birth_date', 'phone', 'national_id', 'address', 'blood_type', 'allergies', 'chronic_diseases', 'notes'],
    searchable: ['name', 'phone', 'national_id', 'address'],
    sortable: ['name', 'gender', 'birth_date', 'phone', 'blood_type'],
    access: { read: all, write: all, delete: staff },
    validate(d: Data, mode) {
      if (mode === 'create' || 'name' in d) {
        need(d.name, 'اسم المريض');
        if (String(d.name).trim().length < 3) throw new Error('اسم المريض قصير جدا');
      }
      phone(d.phone);
      if (!blank(d.birth_date) && (!isDate(d.birth_date) || String(d.birth_date) > new Date().toISOString().slice(0, 10))) throw new Error('تاريخ الميلاد غير صحيح');
      if (!blank(d.national_id) && !/^\d{14}$/.test(String(d.national_id))) throw new Error('الرقم القومي يجب أن يكون 14 رقما');
    }
  },
  appointments: {
    table: 'appointments',
    view: 'v_appointments',
    columns: ['patient_id', 'doctor_id', 'date', 'time', 'type', 'status', 'urgent', 'reason', 'notes'],
    searchable: ['patient_name', 'doctor_name', 'reason', 'patient_phone'],
    sortable: ['date', 'time', 'patient_name', 'doctor_name', 'type', 'status', 'doctor_id', 'patient_id', 'urgent', 'doctor_specialty'],
    access: rw,
    validate(d: Data, mode, { db, id }) {
      const cur = (id ? db.prepare('SELECT * FROM appointments WHERE id = ?').get(id) : {}) as Data | undefined;
      if (id && !cur) throw new Error('الموعد غير موجود');
      const m: Data = { ...cur, ...d };
      need(m.patient_id, 'المريض'); need(m.doctor_id, 'الطبيب');
      if (!isDate(m.date)) throw new Error('تاريخ الموعد غير صحيح');
      if (!isTime(m.time)) throw new Error('وقت الموعد غير صحيح');
      if (mode === 'create' || 'patient_id' in d) exists(db, 'patients', m.patient_id, 'المريض');
      if (mode === 'create' || 'doctor_id' in d) exists(db, 'doctors', m.doctor_id, 'الطبيب');
      if (m.status === 'ملغي') return;
      const doc = db.prepare('SELECT status FROM doctors WHERE id = ?').get(m.doctor_id) as { status: string } | undefined;
      if (doc && doc.status !== 'متاح' && (mode === 'create' || 'doctor_id' in d || 'date' in d || 'time' in d))
        throw new Error(`الطبيب حاليا "${doc.status}"`);
      const clash = db.prepare(`SELECT patient_id FROM appointments WHERE doctor_id = ? AND date = ? AND time = ? AND status != 'ملغي' AND id != ?`)
        .get(m.doctor_id, m.date, m.time, id ?? 0);
      if (clash) throw new Error('هذا الطبيب لديه موعد آخر في نفس الوقت');
      const pc = db.prepare(`SELECT 1 FROM appointments WHERE patient_id = ? AND date = ? AND time = ? AND status != 'ملغي' AND id != ?`)
        .get(m.patient_id, m.date, m.time, id ?? 0);
      if (pc) throw new Error('لدى المريض موعد آخر في نفس الوقت');
    }
  },
  medical_records: {
    table: 'medical_records',
    view: 'v_records',
    columns: ['patient_id', 'doctor_id', 'appointment_id', 'date', 'complaint', 'diagnosis', 'treatment', 'prescription', 'weight', 'blood_pressure', 'temperature', 'next_visit'],
    searchable: ['patient_name', 'doctor_name', 'diagnosis', 'complaint', 'prescription'],
    sortable: ['date', 'patient_name', 'doctor_name', 'diagnosis', 'patient_id'],
    access: rw,
    validate(d: Data, mode, { db }) {
      if (mode === 'create' || 'patient_id' in d) { need(d.patient_id, 'المريض'); exists(db, 'patients', d.patient_id, 'المريض'); }
      if (mode === 'create' || 'diagnosis' in d) need(d.diagnosis, 'التشخيص');
      if (mode === 'create' || 'date' in d) if (!isDate(d.date)) throw new Error('تاريخ السجل غير صحيح');
      if (!blank(d.next_visit) && !isDate(d.next_visit)) throw new Error('تاريخ الزيارة القادمة غير صحيح');
      if (!blank(d.blood_pressure) && !/^\d{2,3}\/\d{2,3}$/.test(String(d.blood_pressure))) throw new Error('ضغط الدم يكتب هكذا 120/80');
      num(d.weight, 'الوزن', 1, 400); num(d.temperature, 'درجة الحرارة', 30, 45);
    }
  },
  notes: {
    table: 'notes',
    view: 'v_notes',
    columns: ['title', 'body', 'date', 'patient_id', 'priority', 'done'],
    searchable: ['title', 'body', 'patient_name'],
    sortable: ['date', 'title', 'priority', 'done'],
    access: rw,
    validate(d: Data, mode) {
      if (mode === 'create' || 'title' in d) need(d.title, 'عنوان الملاحظة');
      if (mode === 'create' || 'date' in d) if (!isDate(d.date)) throw new Error('التاريخ غير صحيح');
    }
  },
  medicines: {
    table: 'medicines',
    view: 'v_medicines',
    columns: ['name', 'generic_name', 'form', 'strength', 'category', 'stock', 'min_stock', 'price', 'expiry_date'],
    searchable: ['name', 'generic_name', 'category'],
    sortable: ['name', 'form', 'category', 'stock', 'price', 'expiry_date', 'min_stock', 'is_low'],
    access: { read: all, write: staff, delete: staff },
    validate(d: Data, mode) {
      if (mode === 'create' || 'name' in d) need(d.name, 'اسم الدواء');
      num(d.stock, 'الكمية', 0, 1e7, true); num(d.min_stock, 'حد الطلب', 0, 1e7, true); num(d.price, 'السعر', 0);
      if (!blank(d.expiry_date) && !isDate(d.expiry_date)) throw new Error('تاريخ الصلاحية غير صحيح');
    }
  },
  lab_tests: {
    table: 'lab_tests',
    view: 'v_lab',
    columns: ['patient_id', 'doctor_id', 'test_name', 'category', 'date', 'status', 'result', 'normal_range', 'price'],
    searchable: ['patient_name', 'test_name', 'doctor_name', 'category'],
    sortable: ['date', 'patient_name', 'test_name', 'status', 'price', 'patient_id'],
    access: rw,
    validate(d: Data, mode, { db, id }) {
      const cur = (id ? db.prepare('SELECT * FROM lab_tests WHERE id = ?').get(id) : {}) as Data | undefined;
      const m: Data = { ...cur, ...d };
      need(m.patient_id, 'المريض'); exists(db, 'patients', m.patient_id, 'المريض');
      need(m.test_name, 'اسم التحليل');
      if (!isDate(m.date)) throw new Error('تاريخ التحليل غير صحيح');
      if (m.status === 'جاهز' && blank(m.result)) throw new Error('اكتب النتيجة قبل تحديد الحالة "جاهز"');
      num(m.price, 'السعر', 0);
    }
  }
};
