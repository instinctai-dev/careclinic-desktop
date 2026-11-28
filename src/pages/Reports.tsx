import { useCallback, useEffect, useState } from 'react';
import { Printer } from 'lucide-react';
import { call } from '../lib/api';
import { addDaysIso, fmtMoney, fmtNumber, todayIso } from '../lib/format';
import { DonutChart, ExportButton, LineChart, useToast, type Datum } from '../ui';

interface Totals { appointments: number; done: number; cancelled: number; newPatients: number; records: number; labs: number; revenueConsult: number; revenueLab: number; revenue: number; lowStock: number; expiredMeds: number }
interface DoctorRow { name: string; specialty: string; total: number; done: number; cancelled: number; revenue: number }
interface Report { from: string; to: string; totals: Totals; byStatus: Datum[]; byType: Datum[]; byDoctor: DoctorRow[]; byDay: Datum[]; topDiagnoses: Datum[]; byGender: Datum[] }

function Bars({ data }: { data: Datum[] }) {
  const max = Math.max(1, ...data.map((d) => d.value));
  if (data.length === 0) return <div className="empty">لا توجد بيانات في هذه الفترة</div>;
  return <div className="bar-list">{data.map((d) => <div className="bar-row" key={d.label}><span>{d.label}</span><div className="bar"><i style={{ width: `${(d.value / max) * 100}%` }} /></div><b>{fmtNumber(d.value)}</b></div>)}</div>;
}

export default function Reports() {
  const toast = useToast();
  const [from, setFrom] = useState(addDaysIso(todayIso(), -29));
  const [to, setTo] = useState(todayIso());
  const [r, setR] = useState<Report | null>(null);
  const load = useCallback(() => {
    if (from > to) { toast.push('تاريخ البداية بعد تاريخ النهاية', 'error'); return; }
    void call<Report>('clinic:report', { from, to }).then(setR).catch((e: Error) => toast.push(e.message, 'error'));
  }, [from, to, toast]);
  useEffect(load, [load]);
  const preset = (days: number) => { setTo(todayIso()); setFrom(addDaysIso(todayIso(), -(days - 1))); };
  const month = () => { const t = todayIso(); setFrom(t.slice(0, 8) + '01'); setTo(t); };
  const year = () => { const t = todayIso(); setFrom(t.slice(0, 4) + '-01-01'); setTo(t); };
  const t = r?.totals;
  const exportData = () => ({
    title: `تقرير العيادة ${from} إلى ${to}`,
    columns: [{ key: 'doctor', label: 'الطبيب' }, { key: 'specialty', label: 'التخصص' }, { key: 'total', label: 'المواعيد' }, { key: 'done', label: 'تم الكشف' }, { key: 'cancelled', label: 'ملغي' }, { key: 'revenue', label: 'إيراد الكشف' }],
    rows: (r?.byDoctor ?? []).map((d) => ({ doctor: d.name, specialty: d.specialty, total: d.total, done: d.done, cancelled: d.cancelled, revenue: d.revenue }))
  });
  const days: Datum[] = (r?.byDay ?? []).map((d) => ({ label: d.label.slice(5), value: d.value }));
  return (
    <>
      <div className="page-head">
        <div><h1>التقارير</h1><div className="sub">ملخص نشاط العيادة خلال فترة محددة</div></div>
        <div className="toolbar">
          <ExportButton getData={exportData} />
          <button className="btn" onClick={() => window.print()}><Printer size={16} />طباعة</button>
        </div>
      </div>
      <div className="filters">
        <div className="tabs"><button onClick={() => preset(7)}>7 أيام</button><button onClick={() => preset(30)}>30 يوما</button><button onClick={month}>هذا الشهر</button><button onClick={year}>هذا العام</button></div>
        <label className="row-gap">من <input className="input" type="date" value={from} onChange={(e) => setFrom(e.target.value)} /></label>
        <label className="row-gap">إلى <input className="input" type="date" value={to} onChange={(e) => setTo(e.target.value)} /></label>
      </div>
      {t && (
        <div className="kpi-row">
          <div className="kpi"><div className="k-label">إجمالي المواعيد</div><div className="k-val">{fmtNumber(t.appointments)}</div><div className="k-sub">{fmtNumber(t.done)} تم الكشف · {fmtNumber(t.cancelled)} ملغي</div></div>
          <div className="kpi"><div className="k-label">مرضى جدد</div><div className="k-val">{fmtNumber(t.newPatients)}</div></div>
          <div className="kpi"><div className="k-label">سجلات طبية</div><div className="k-val">{fmtNumber(t.records)}</div></div>
          <div className="kpi"><div className="k-label">طلبات تحاليل</div><div className="k-val">{fmtNumber(t.labs)}</div></div>
          <div className="kpi"><div className="k-label">الإيرادات</div><div className="k-val">{fmtMoney(t.revenue)}</div><div className="k-sub">كشف {fmtMoney(t.revenueConsult)} · تحاليل {fmtMoney(t.revenueLab)}</div></div>
          <div className="kpi"><div className="k-label">تنبيهات المخزون</div><div className="k-val">{fmtNumber(t.lowStock)}</div><div className="k-sub">{fmtNumber(t.expiredMeds)} منتهي الصلاحية</div></div>
        </div>
      )}
      {r && (
        <div className="grid-2">
          <div className="card"><h3>المواعيد حسب الحالة</h3><DonutChart data={r.byStatus} /></div>
          <div className="card"><h3>المواعيد يوميا</h3>{days.length > 1 ? <LineChart data={days.slice(-31)} /> : <div className="empty">لا توجد بيانات كافية</div>}</div>
          <div className="card"><h3>أكثر التشخيصات</h3><Bars data={r.topDiagnoses} /></div>
          <div className="card"><h3>نوع الزيارة والمرضى حسب الجنس</h3><Bars data={[...r.byType, ...r.byGender]} /></div>
          <div className="card" style={{ gridColumn: '1 / -1' }}>
            <h3>أداء الأطباء</h3>
            <div className="table-wrap"><table className="table compact"><thead><tr><th>الطبيب</th><th>التخصص</th><th>المواعيد</th><th>تم الكشف</th><th>ملغي</th><th>إيراد الكشف</th></tr></thead>
              <tbody>{r.byDoctor.map((d) => <tr key={d.name}><td>{d.name}</td><td>{d.specialty}</td><td>{fmtNumber(d.total)}</td><td>{fmtNumber(d.done)}</td><td>{fmtNumber(d.cancelled)}</td><td>{fmtMoney(d.revenue)}</td></tr>)}</tbody></table>
              {r.byDoctor.length === 0 && <div className="empty">لا توجد بيانات في هذه الفترة</div>}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
