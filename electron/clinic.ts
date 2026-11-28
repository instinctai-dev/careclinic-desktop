import type Database from 'better-sqlite3';
import { seedDemo } from './seed';

type DB = Database.Database;
type Row = Record<string, unknown>;

const pad = (n: number) => String(n).padStart(2, '0');
export const isoDate = (d: Date) => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
const addDays = (iso: string, n: number) => { const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); return isoDate(d); };
const n = (db: DB, sql: string, ...p: unknown[]) => (db.prepare(sql).get(...p) as { n: number }).n;
const pct = (cur: number, prev: number) => (prev > 0 ? Math.round(((cur - prev) / prev) * 100) : cur > 0 ? 100 : 0);
const OPEN = `status IN ('قادم','قيد الانتظار')`;
const DATE_RE = /^\d{4}-\d{2}-\d{2}$/;
const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const WEEKDAYS = ['الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة', 'السبت'];

export function dashboard(db: DB, today: string) {
  const prevWeekday = addDays(today, -7);
  const urgent = n(db, `SELECT COUNT(*) n FROM appointments WHERE urgent = 1 AND ${OPEN} AND date >= ?`, today);
  const urgentThis = n(db, `SELECT COUNT(*) n FROM appointments WHERE urgent = 1 AND date BETWEEN ? AND ?`, addDays(today, -3), addDays(today, 3));
  const urgentPrev = n(db, `SELECT COUNT(*) n FROM appointments WHERE urgent = 1 AND date BETWEEN ? AND ?`, addDays(today, -10), addDays(today, -4));
  const todayCount = n(db, `SELECT COUNT(*) n FROM appointments WHERE date = ? AND status != 'ملغي'`, today);
  const prevCount = n(db, `SELECT COUNT(*) n FROM appointments WHERE date = ? AND status != 'ملغي'`, prevWeekday);
  const created = (table: string, days: number, offset: number) =>
    n(db, `SELECT COUNT(*) n FROM ${table} WHERE date(created_at) > date(?, ?) AND date(created_at) <= date(?, ?)`, today, `-${days + offset} days`, today, `-${offset} days`);
  const patients = n(db, 'SELECT COUNT(*) n FROM patients');
  const medicines = n(db, 'SELECT COUNT(*) n FROM medicines');
  return {
    today,
    cards: {
      urgent: { value: urgent, trend: pct(urgentThis, urgentPrev) },
      doctors: { value: n(db, 'SELECT COUNT(*) n FROM doctors'), trend: 0 },
      appointmentsToday: { value: todayCount, trend: pct(todayCount, prevCount) },
      patients: { value: patients, trend: pct(created('patients', 30, 0), created('patients', 30, 30)) },
      medicines: { value: medicines, trend: pct(created('medicines', 30, 0), created('medicines', 30, 30)) }
    },
    latest: db.prepare(`SELECT * FROM v_appointments WHERE date >= ? ORDER BY date, time LIMIT 5`).all(today) as Row[],
    upcoming: db.prepare(`SELECT * FROM v_appointments WHERE date >= ? AND status != 'تم الكشف' ORDER BY date, time LIMIT 5`).all(today) as Row[],
    notes: db.prepare(`SELECT * FROM v_notes WHERE date = ? ORDER BY done, CASE priority WHEN 'عاجلة' THEN 0 WHEN 'مهمة' THEN 1 ELSE 2 END, id LIMIT 6`).all(today) as Row[]
  };
}

/** Appointments vs distinct patients for the dashboard chart. range: week (Sat..Fri), month (days of month), year (12 months). */
export function chart(db: DB, range: 'week' | 'month' | 'year', today: string) {
  const labels: string[] = [];
  const keys: string[] = [];
  const t = new Date(today + 'T00:00:00');
  let like = false;
  if (range === 'week') {
    const start = addDays(today, -((t.getDay() + 1) % 7)); // Saturday of this week
    for (let i = 0; i < 7; i++) { const d = addDays(start, i); keys.push(d); labels.push(WEEKDAYS[new Date(d + 'T00:00:00').getDay()]); }
  } else if (range === 'month') {
    const days = new Date(t.getFullYear(), t.getMonth() + 1, 0).getDate();
    for (let i = 1; i <= days; i++) { keys.push(`${t.getFullYear()}-${pad(t.getMonth() + 1)}-${pad(i)}`); labels.push(String(i)); }
  } else {
    like = true;
    for (let i = 0; i < 12; i++) { keys.push(`${t.getFullYear()}-${pad(i + 1)}`); labels.push(MONTHS[i]); }
  }
  const rows = db.prepare(
    `SELECT ${like ? 'substr(date,1,7)' : 'date'} AS k, COUNT(*) AS a, COUNT(DISTINCT patient_id) AS p
     FROM appointments WHERE status != 'ملغي' AND ${like ? 'substr(date,1,4) = ?' : 'date BETWEEN ? AND ?'} GROUP BY k`
  ).all(...(like ? [String(t.getFullYear())] : [keys[0], keys[keys.length - 1]])) as { k: string; a: number; p: number }[];
  const m = new Map(rows.map((r) => [r.k, r]));
  return { labels, appointments: keys.map((k) => m.get(k)?.a ?? 0), patients: keys.map((k) => m.get(k)?.p ?? 0) };
}

export function calendarMonth(db: DB, ym: string) {
  if (!/^\d{4}-\d{2}$/.test(ym)) throw new Error('شهر غير صحيح');
  const rows = db.prepare(`SELECT date, COUNT(*) AS c FROM appointments WHERE substr(date,1,7) = ? AND status != 'ملغي' GROUP BY date`).all(ym) as { date: string; c: number }[];
  return Object.fromEntries(rows.map((r) => [r.date, r.c]));
}

export function patientFile(db: DB, id: number) {
  const patient = db.prepare('SELECT * FROM patients WHERE id = ?').get(id);
  if (!patient) throw new Error('المريض غير موجود');
  return {
    patient,
    appointments: db.prepare('SELECT * FROM v_appointments WHERE patient_id = ? ORDER BY date DESC, time DESC LIMIT 100').all(id),
    records: db.prepare('SELECT * FROM v_records WHERE patient_id = ? ORDER BY date DESC, id DESC LIMIT 100').all(id),
    labs: db.prepare('SELECT * FROM v_lab WHERE patient_id = ? ORDER BY date DESC, id DESC LIMIT 100').all(id)
  };
}

export function report(db: DB, from: string, to: string) {
  if (!DATE_RE.test(from) || !DATE_RE.test(to) || from > to) throw new Error('الفترة غير صحيحة');
  const A = `FROM appointments a JOIN doctors d ON d.id = a.doctor_id WHERE a.date BETWEEN ? AND ?`;
  const total = n(db, `SELECT COUNT(*) n ${A}`, from, to);
  const done = n(db, `SELECT COUNT(*) n ${A} AND a.status = 'تم الكشف'`, from, to);
  const cancelled = n(db, `SELECT COUNT(*) n ${A} AND a.status = 'ملغي'`, from, to);
  const consult = (db.prepare(`SELECT COALESCE(SUM(d.fee),0) s ${A} AND a.status = 'تم الكشف'`).get(from, to) as { s: number }).s;
  const lab = (db.prepare(`SELECT COALESCE(SUM(price),0) s FROM lab_tests WHERE status = 'جاهز' AND date BETWEEN ? AND ?`).get(from, to) as { s: number }).s;
  return {
    from, to,
    totals: {
      appointments: total, done, cancelled,
      newPatients: n(db, `SELECT COUNT(*) n FROM patients WHERE date(created_at) BETWEEN ? AND ?`, from, to),
      records: n(db, `SELECT COUNT(*) n FROM medical_records WHERE date BETWEEN ? AND ?`, from, to),
      labs: n(db, `SELECT COUNT(*) n FROM lab_tests WHERE date BETWEEN ? AND ?`, from, to),
      revenueConsult: consult, revenueLab: lab, revenue: consult + lab,
      lowStock: n(db, 'SELECT COUNT(*) n FROM medicines WHERE stock <= min_stock'),
      expiredMeds: n(db, `SELECT COUNT(*) n FROM medicines WHERE expiry_date IS NOT NULL AND expiry_date < ?`, to)
    },
    byStatus: db.prepare(`SELECT a.status AS label, COUNT(*) AS value ${A} GROUP BY a.status ORDER BY value DESC`).all(from, to),
    byType: db.prepare(`SELECT a.type AS label, COUNT(*) AS value ${A} GROUP BY a.type`).all(from, to),
    byDoctor: db.prepare(
      `SELECT d.name AS name, d.specialty AS specialty, COUNT(*) AS total,
              SUM(a.status = 'تم الكشف') AS done, SUM(a.status = 'ملغي') AS cancelled,
              COALESCE(SUM(CASE WHEN a.status = 'تم الكشف' THEN d.fee END), 0) AS revenue
       ${A} GROUP BY d.id ORDER BY total DESC`).all(from, to),
    byDay: db.prepare(`SELECT a.date AS label, COUNT(*) AS value ${A} AND a.status != 'ملغي' GROUP BY a.date ORDER BY a.date`).all(from, to),
    topDiagnoses: db.prepare(`SELECT diagnosis AS label, COUNT(*) AS value FROM medical_records WHERE date BETWEEN ? AND ? GROUP BY diagnosis ORDER BY value DESC LIMIT 8`).all(from, to),
    byGender: db.prepare(`SELECT p.gender AS label, COUNT(DISTINCT a.patient_id) AS value FROM appointments a JOIN patients p ON p.id = a.patient_id WHERE a.date BETWEEN ? AND ? AND a.status = 'تم الكشف' GROUP BY p.gender`).all(from, to)
  };
}

export function globalSearch(db: DB, q: string) {
  const term = String(q ?? '').trim();
  if (term.length < 1) return { patients: [], doctors: [], medicines: [] };
  const like = `%${term.replace(/[%_\\]/g, (m) => '\\' + m)}%`;
  return {
    patients: db.prepare(`SELECT id, name, phone, gender FROM patients WHERE name LIKE ? ESCAPE '\\' OR phone LIKE ? ESCAPE '\\' ORDER BY name LIMIT 6`).all(like, like),
    doctors: db.prepare(`SELECT id, name, specialty FROM doctors WHERE name LIKE ? ESCAPE '\\' OR specialty LIKE ? ESCAPE '\\' ORDER BY name LIMIT 4`).all(like, like),
    medicines: db.prepare(`SELECT id, name, stock FROM medicines WHERE name LIKE ? ESCAPE '\\' OR generic_name LIKE ? ESCAPE '\\' ORDER BY name LIMIT 4`).all(like, like)
  };
}

export interface Alert { id: string; tone: 'danger' | 'warning' | 'info' | 'success'; text: string; to: string }
export function notifications(db: DB, today: string) {
  const alerts: Alert[] = [];
  const urgent = n(db, `SELECT COUNT(*) n FROM appointments WHERE urgent = 1 AND ${OPEN} AND date BETWEEN ? AND ?`, today, addDays(today, 3));
  if (urgent) alerts.push({ id: 'urgent', tone: 'danger', text: `${urgent} مراجعات عاجلة خلال 3 أيام`, to: '/appointments?urgent=1' });
  const low = n(db, 'SELECT COUNT(*) n FROM medicines WHERE stock <= min_stock');
  if (low) alerts.push({ id: 'low', tone: 'warning', text: `${low} أصناف أدوية وصلت لحد الطلب أو نفدت`, to: '/medicines?view=low' });
  const expired = n(db, `SELECT COUNT(*) n FROM medicines WHERE expiry_date IS NOT NULL AND expiry_date < ?`, today);
  if (expired) alerts.push({ id: 'expired', tone: 'danger', text: `${expired} أصناف منتهية الصلاحية`, to: '/medicines?view=expired' });
  const soon = n(db, `SELECT COUNT(*) n FROM medicines WHERE expiry_date BETWEEN ? AND ?`, today, addDays(today, 30));
  if (soon) alerts.push({ id: 'soon', tone: 'warning', text: `${soon} أصناف تنتهي صلاحيتها خلال 30 يوما`, to: '/medicines?view=expiring' });
  const waiting = n(db, `SELECT COUNT(*) n FROM appointments WHERE date = ? AND status = 'قيد الانتظار'`, today);
  if (waiting) alerts.push({ id: 'waiting', tone: 'info', text: `${waiting} مرضى في الانتظار الآن`, to: '/appointments' });
  const mail = db.prepare(`SELECT id, patient_name, test_name, date FROM v_lab WHERE status = 'جاهز' AND date >= ? ORDER BY date DESC, id DESC LIMIT 8`).all(addDays(today, -3)) as Row[];
  return { alerts, mail };
}

export function clearClinicData(db: DB): void {
  db.transaction(() => {
    for (const t of ['lab_tests', 'medical_records', 'appointments', 'notes', 'medicines', 'patients', 'doctors']) db.exec(`DELETE FROM ${t}`);
    db.exec(`DELETE FROM sqlite_sequence WHERE name IN ('lab_tests','medical_records','appointments','notes','medicines','patients','doctors')`);
  })();
}

export function loadDemoData(db: DB): void {
  const any = ['patients', 'doctors', 'medicines', 'appointments'].some((t) => n(db, `SELECT COUNT(*) n FROM ${t}`) > 0);
  if (any) throw new Error('توجد بيانات حالية. احذف البيانات أولا ثم حمّل البيانات التجريبية.');
  seedDemo(db);
}

/** First launch: load demo data once so the app is not empty; the admin can clear it from Settings. */
export function initFirstRun(db: DB): void {
  const done = db.prepare(`SELECT 1 FROM settings WHERE key = 'demo_initialized'`).get();
  if (done) return;
  const empty = ['patients', 'doctors', 'medicines', 'appointments'].every((t) => n(db, `SELECT COUNT(*) n FROM ${t}`) === 0);
  if (empty) seedDemo(db);
  const st = db.prepare('INSERT OR IGNORE INTO settings (key, value) VALUES (?, ?)');
  st.run('demo_initialized', '1'); st.run('companyName', 'CareClinic'); st.run('currency', 'ج.م');
}
