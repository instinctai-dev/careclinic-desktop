import Database from 'better-sqlite3';
import { describe, expect, it } from 'vitest';
import { runMigrations } from '../electron/db/migrations';
import { Repository } from '../electron/db/repository';
import { entities } from '../electron/entities';
import { calendarMonth, chart, clearClinicData, dashboard, globalSearch, initFirstRun, isoDate, loadDemoData, notifications, patientFile, report } from '../electron/clinic';

const fresh = () => { const db = new Database(':memory:'); db.pragma('foreign_keys = ON'); runMigrations(db); return db; };
const demo = () => { const db = fresh(); loadDemoData(db); return db; };
const today = isoDate(new Date());
const repo = (db: Database.Database, name: string) => new Repository(db, entities[name]);
const count = (db: Database.Database, t: string) => (db.prepare(`SELECT COUNT(*) n FROM ${t}`).get() as { n: number }).n;

describe('demo data', () => {
  it('loads a realistic data set with no double bookings', () => {
    const db = demo();
    expect(count(db, 'doctors')).toBe(8);
    expect(count(db, 'patients')).toBe(150);
    expect(count(db, 'appointments')).toBeGreaterThan(300);
    expect(db.prepare(`SELECT COUNT(*) n FROM (SELECT 1 FROM appointments WHERE status != 'ملغي' GROUP BY doctor_id, date, time HAVING COUNT(*) > 1)`).get()).toEqual({ n: 0 });
    expect(() => loadDemoData(db)).toThrow();
    clearClinicData(db);
    expect(count(db, 'patients')).toBe(0);
  });
  it('first run seeds once', () => {
    const db = fresh();
    initFirstRun(db);
    const n = count(db, 'patients');
    expect(n).toBe(150);
    clearClinicData(db);
    initFirstRun(db);
    expect(count(db, 'patients')).toBe(0);
  });
});

describe('validation', () => {
  it('rejects bad patients, doctors and medicines', () => {
    const db = fresh();
    expect(() => repo(db, 'patients').create({ name: '' })).toThrow(/اسم المريض/);
    expect(() => repo(db, 'patients').create({ name: 'محمد علي', phone: 'abc' })).toThrow(/الهاتف/);
    expect(() => repo(db, 'patients').create({ name: 'محمد علي', national_id: '123' })).toThrow(/14/);
    expect(() => repo(db, 'patients').create({ name: 'محمد علي', birth_date: '2999-01-01' })).toThrow(/الميلاد/);
    expect(() => repo(db, 'doctors').create({ name: 'د. س', specialty: 'باطنة', email: 'x' })).toThrow(/البريد/);
    expect(() => repo(db, 'medicines').create({ name: 'x', stock: -1 })).toThrow(/الكمية/);
    expect(() => repo(db, 'medicines').create({ name: 'x', stock: 1.5 })).toThrow(/الكمية/);
  });
  it('prevents double booking and bookings with doctors on leave', () => {
    const db = fresh();
    const p1 = repo(db, 'patients').create({ name: 'مريض أول' }).id as number;
    const p2 = repo(db, 'patients').create({ name: 'مريض ثان' }).id as number;
    const d = repo(db, 'doctors').create({ name: 'د. أحمد', specialty: 'باطنة' }).id as number;
    const leave = repo(db, 'doctors').create({ name: 'د. سارة', specialty: 'أطفال', status: 'في إجازة' }).id as number;
    const a = repo(db, 'appointments');
    const first = a.create({ patient_id: p1, doctor_id: d, date: today, time: '10:00' });
    expect(first.patient_name).toBe('مريض أول');
    expect(() => a.create({ patient_id: p2, doctor_id: d, date: today, time: '10:00' })).toThrow(/نفس الوقت/);
    expect(() => a.create({ patient_id: p1, doctor_id: leave, date: today, time: '10:00' })).toThrow(/إجازة/);
    expect(() => a.create({ patient_id: p2, doctor_id: d, date: '2026-13-40', time: '10:00' })).toThrow(/تاريخ/);
    expect(() => a.create({ patient_id: p2, doctor_id: d, date: today, time: '25:00' })).toThrow(/وقت/);
    expect(() => a.create({ patient_id: 999, doctor_id: d, date: today, time: '11:00' })).toThrow(/غير موجود/);
    const ok = a.create({ patient_id: p2, doctor_id: d, date: today, time: '10:30' });
    expect(() => a.update(ok.id as number, { time: '10:00' })).toThrow(/نفس الوقت/);
    expect(a.update(ok.id as number, { status: 'تم الكشف' })?.status).toBe('تم الكشف');
    a.update(first.id as number, { status: 'ملغي' });
    expect(a.update(ok.id as number, { time: '10:00' })?.time).toBe('10:00');
  });
  it('validates records and lab results; blocks deleting doctors with appointments', () => {
    const db = fresh();
    const p = repo(db, 'patients').create({ name: 'مريض أول' }).id as number;
    const d = repo(db, 'doctors').create({ name: 'د. أحمد', specialty: 'باطنة' }).id as number;
    expect(() => repo(db, 'medical_records').create({ patient_id: p, date: today, diagnosis: '', blood_pressure: '120/80' })).toThrow(/التشخيص/);
    expect(() => repo(db, 'medical_records').create({ patient_id: p, date: today, diagnosis: 'x', blood_pressure: '12080' })).toThrow(/120\/80/);
    expect(repo(db, 'medical_records').create({ patient_id: p, date: today, diagnosis: 'x', blood_pressure: '120/80' }).patient_name).toBe('مريض أول');
    expect(() => repo(db, 'lab_tests').create({ patient_id: p, test_name: 'سكر', date: today, status: 'جاهز' })).toThrow(/النتيجة/);
    repo(db, 'appointments').create({ patient_id: p, doctor_id: d, date: today, time: '09:00' });
    expect(() => repo(db, 'doctors').remove(d)).toThrow(/FOREIGN KEY/);
    expect(repo(db, 'patients').remove(p)).toBe(true); // cascades
    expect(count(db, 'appointments')).toBe(0);
  });
});

describe('aggregates', () => {
  const db = demo();
  it('dashboard', () => {
    const d = dashboard(db, today);
    expect(d.cards.doctors.value).toBe(8);
    expect(d.cards.patients.value).toBe(150);
    expect(d.cards.medicines.value).toBe(80);
    expect(d.latest.length).toBeGreaterThan(0);
    expect(d.notes.length).toBeGreaterThan(0);
  });
  it('chart ranges', () => {
    for (const [r, len] of [['week', 7], ['year', 12]] as const) {
      const c = chart(db, r, today);
      expect(c.labels).toHaveLength(len);
      expect(c.appointments).toHaveLength(len);
      c.appointments.forEach((v, i) => expect(c.patients[i]).toBeLessThanOrEqual(v));
    }
    expect(chart(db, 'month', today).labels.length).toBeGreaterThanOrEqual(28);
    expect(chart(db, 'week', today).labels[0]).toBe('السبت');
  });
  it('calendar, patient file, search, notifications', () => {
    expect(Object.keys(calendarMonth(db, today.slice(0, 7))).length).toBeGreaterThan(0);
    expect(() => calendarMonth(db, 'x')).toThrow();
    const f = patientFile(db, 1);
    expect((f.patient as { id: number }).id).toBe(1);
    expect(() => patientFile(db, 99999)).toThrow();
    expect(globalSearch(db, '%').patients).toHaveLength(0);
    expect(globalSearch(db, 'د.').doctors.length).toBeGreaterThan(0);
    expect(notifications(db, today).alerts.length).toBeGreaterThan(0);
  });
  it('report totals are consistent', () => {
    const from = new Date(); from.setDate(from.getDate() - 30);
    const r = report(db, isoDate(from), today);
    const s = r.byStatus.reduce((a, x) => a + (x as { value: number }).value, 0);
    expect(s).toBe(r.totals.appointments);
    expect(r.totals.done + r.totals.cancelled).toBeLessThanOrEqual(r.totals.appointments);
    expect(r.totals.revenue).toBe(r.totals.revenueConsult + r.totals.revenueLab);
    expect(r.byDoctor.length).toBeGreaterThan(0);
    expect(() => report(db, '2026-02-01', '2026-01-01')).toThrow();
  });
});
