import { useCallback, useEffect, useMemo, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { AlertTriangle, ArrowDown, ArrowUp, BarChart3, CalendarCheck, CalendarDays, ChevronLeft, ChevronRight, FilePlus2, FolderOpen, HeartPulse, Pill, StickyNote, UserPlus, Users, Stethoscope, CalendarPlus, Zap, Minus } from 'lucide-react';
import { call, entity } from '../lib/api';
import { fmtNumber, fmtTime, todayIso } from '../lib/format';
import { AreaChart } from '../ui/AreaChart';
import { Avatar, StatusPill, useToast } from '../ui';
import type { Appointment, ApptStatus, Note } from '../lib/types';
import hero from '../assets/hero.jpg';

interface Card { value: number; trend: number }
interface Dash {
  today: string;
  cards: { urgent: Card; doctors: Card; appointmentsToday: Card; patients: Card; medicines: Card };
  latest: Appointment[]; upcoming: Appointment[]; notes: Note[];
}
interface ChartData { labels: string[]; appointments: number[]; patients: number[] }
type Range = 'week' | 'month' | 'year';

const MONTHS = ['يناير', 'فبراير', 'مارس', 'أبريل', 'مايو', 'يونيو', 'يوليو', 'أغسطس', 'سبتمبر', 'أكتوبر', 'نوفمبر', 'ديسمبر'];
const WEEKDAYS = ['السبت', 'الأحد', 'الاثنين', 'الثلاثاء', 'الأربعاء', 'الخميس', 'الجمعة'];

function Trend({ v }: { v: number }) {
  const cls = v > 0 ? 'up' : v < 0 ? 'down' : 'flat';
  const Icon = v > 0 ? ArrowUp : v < 0 ? ArrowDown : Minus;
  return <span className={`trend ${cls}`}><Icon size={13} />{Math.abs(v)}%</span>;
}

function StatTile({ tone, icon: Icon, label, value, unit, trend }: { tone: string; icon: typeof Users; label: string; value: number; unit: string; trend: number }) {
  return (
    <div className={`stat-tile ${tone}`}>
      <div className="st-top">
        <span className="st-ico"><Icon size={22} /></span>
        <div className="st-txt"><div className="st-label">{label}</div></div>
      </div>
      <div className="st-value">{fmtNumber(value)}</div>
      <div className="st-unit">{unit}</div>
      <Trend v={trend} />
    </div>
  );
}

function MiniCalendar({ today }: { today: string }) {
  const nav = useNavigate();
  const [ym, setYm] = useState(today.slice(0, 7));
  const [counts, setCounts] = useState<Record<string, number>>({});
  useEffect(() => { void call<Record<string, number>>('clinic:calendar', { month: ym }).then(setCounts).catch(() => setCounts({})); }, [ym]);
  const [y, m] = ym.split('-').map(Number);
  const first = new Date(y, m - 1, 1);
  const offset = (first.getDay() + 1) % 7; // week starts on Saturday
  const days = new Date(y, m, 0).getDate();
  const cells: (number | null)[] = [...Array(offset).fill(null), ...Array.from({ length: days }, (_, i) => i + 1)];
  const shift = (d: number) => { const nd = new Date(y, m - 1 + d, 1); setYm(`${nd.getFullYear()}-${String(nd.getMonth() + 1).padStart(2, '0')}`); };
  return (
    <div className="panel">
      <div className="panel-head"><h3><CalendarDays size={18} />المواعيد القادمة</h3></div>
      <div className="cal-nav">
        <button className="icon-btn sm" onClick={() => shift(-1)} aria-label="الشهر السابق"><ChevronRight size={16} /></button>
        <b>{MONTHS[m - 1]} {y}</b>
        <button className="icon-btn sm" onClick={() => shift(1)} aria-label="الشهر التالي"><ChevronLeft size={16} /></button>
      </div>
      <div className="cal-grid">
        {WEEKDAYS.map((d) => <span key={d} className="cal-wd">{d.replace('ال', '')}</span>)}
        {cells.map((d, i) => {
          if (!d) return <span key={`e${i}`} />;
          const iso = `${ym}-${String(d).padStart(2, '0')}`;
          const c = counts[iso] ?? 0;
          return (
            <button key={iso} className={`cal-day${iso === today ? ' today' : ''}${c ? ' has' : ''}`} title={c ? `${c} موعد` : ''} onClick={() => nav(`/appointments?date=${iso}`)}>
              {d}{c > 0 && <i />}
            </button>
          );
        })}
      </div>
    </div>
  );
}

export default function Dashboard() {
  const nav = useNavigate();
  const toast = useToast();
  const [d, setD] = useState<Dash | null>(null);
  const [range, setRange] = useState<Range>('week');
  const [chart, setChart] = useState<ChartData | null>(null);
  const load = useCallback(() => { void call<Dash>('clinic:dashboard').then(setD).catch((e: Error) => toast.push(e.message, 'error')); }, [toast]);
  useEffect(load, [load]);
  useEffect(() => { void call<ChartData>('clinic:chart', { range }).then(setChart).catch(() => setChart(null)); }, [range]);
  const today = d?.today ?? todayIso();
  const toggleNote = async (n: Note) => { await entity<Note>('notes').update(n.id, { done: n.done ? 0 : 1 }); load(); };
  const series = useMemo(() => chart ? [
    { name: 'المواعيد', color: '#22b98d', values: chart.appointments },
    { name: 'عدد المرضى', color: '#1f8ae0', values: chart.patients }
  ] : [], [chart]);

  const quick = [
    { label: 'إضافة مريض', icon: UserPlus, cls: 'purple', to: '/patients?new=1' },
    { label: 'حجز موعد', icon: CalendarPlus, cls: 'blue', to: '/appointments?new=1' },
    { label: 'إضافة دواء', icon: Pill, cls: 'green', to: '/medicines?new=1' },
    { label: 'إضافة تقرير', icon: FilePlus2, cls: 'orange', to: '/records?new=1' },
    { label: 'عرض السجلات', icon: FolderOpen, cls: 'teal', to: '/records' }
  ];

  return (
    <div className="dash">
      <aside className="dash-side">
        <MiniCalendar today={today} />
        <div className="panel">
          <div className="panel-head"><h3><Users size={18} />المرضى القادمون</h3></div>
          {d && d.upcoming.length === 0 && <div className="empty">لا يوجد مرضى قادمون</div>}
          <ul className="up-list">
            {d?.upcoming.map((a) => (
              <li key={a.id} onClick={() => nav(`/appointments?date=${a.date}`)}>
                <Avatar name={a.patient_name} size={38} />
                <div className="up-txt"><b>{a.patient_name}</b><small>{a.doctor_specialty} · {a.type}{a.date !== today ? ` · ${a.date.slice(5).replace('-', '/')}` : ''}</small></div>
                <StatusPill status={a.status as ApptStatus} />
                <ChevronLeft size={16} className="muted" />
              </li>
            ))}
          </ul>
        </div>
      </aside>

      <section className="dash-main">
        <div className="banner" style={{ backgroundImage: `url(${hero})` }}>
          <div className="banner-text">
            <div className="b-title"><HeartPulse size={34} strokeWidth={2.2} /><span>معاً من أجل<br /><em>صحة أفضل</em></span></div>
            <div className="b-sys">نظام إدارة العيادات الطبية</div>
            <div className="b-tag">متابعة دقيقة .. رعاية أفضل .. خدمة أسهل</div>
          </div>
        </div>

        <div className="stat-row">
          <StatTile tone="orange" icon={AlertTriangle} label="المراجعات العاجلة" value={d?.cards.urgent.value ?? 0} unit="حالة" trend={d?.cards.urgent.trend ?? 0} />
          <StatTile tone="pink" icon={Stethoscope} label="الأطباء" value={d?.cards.doctors.value ?? 0} unit="طبيب" trend={d?.cards.doctors.trend ?? 0} />
          <StatTile tone="blue" icon={CalendarCheck} label="مواعيد اليوم" value={d?.cards.appointmentsToday.value ?? 0} unit="موعد" trend={d?.cards.appointmentsToday.trend ?? 0} />
          <StatTile tone="green" icon={Users} label="إجمالي المرضى" value={d?.cards.patients.value ?? 0} unit="مريض مسجل" trend={d?.cards.patients.trend ?? 0} />
          <StatTile tone="purple" icon={Pill} label="إجمالي الأدوية" value={d?.cards.medicines.value ?? 0} unit="صنف دوائي" trend={d?.cards.medicines.trend ?? 0} />
        </div>

        <div className="dash-row">
          <div className="panel chart-panel">
            <div className="panel-head"><h3><BarChart3 size={18} />إحصائيات العيادة</h3></div>
            <div className="tabs">
              {([['week', 'الأسبوع الحالي'], ['month', 'الشهر الحالي'], ['year', 'العام الحالي']] as [Range, string][]).map(([k, l]) => (
                <button key={k} className={range === k ? 'active' : ''} onClick={() => setRange(k)}>{l}</button>
              ))}
            </div>
            <div className="chart-legend">
              <span><i style={{ background: '#22b98d' }} />المواعيد</span>
              <span><i style={{ background: '#1f8ae0' }} />عدد المرضى</span>
            </div>
            {chart && <AreaChart labels={chart.labels} series={series} />}
          </div>

          <div className="panel table-panel">
            <div className="panel-head">
              <h3><CalendarDays size={18} />أحدث المواعيد</h3>
              <button className="btn sm" onClick={() => nav('/appointments')}>عرض الكل</button>
            </div>
            <table className="table compact">
              <thead><tr><th>الوقت</th><th>اسم المريض</th><th>الطبيب</th><th>النوع</th><th>الحالة</th></tr></thead>
              <tbody>
                {d?.latest.map((a) => (
                  <tr key={a.id} onClick={() => nav(`/appointments?date=${a.date}`)} style={{ cursor: 'pointer' }}>
                    <td>{fmtTime(a.time)}{a.date !== today && <small className="muted"> · {a.date.slice(5).replace('-', '/')}</small>}</td>
                    <td><span className="cell-person"><Avatar name={a.patient_name} size={28} />{a.patient_name}</span></td>
                    <td><span className="cell-person"><span>{a.doctor_name}<small>{a.doctor_specialty}</small></span></span></td>
                    <td>{a.type}</td>
                    <td><StatusPill status={a.status as ApptStatus} /></td>
                  </tr>
                ))}
              </tbody>
            </table>
            {d && d.latest.length === 0 && <div className="empty">لا توجد مواعيد قادمة</div>}
          </div>
        </div>

        <div className="dash-row">
          <div className="panel notes-panel">
            <div className="panel-head"><h3><StickyNote size={18} />ملاحظات اليوم</h3></div>
            {d && d.notes.length === 0 ? (
              <div className="notes-empty"><StickyNote size={30} /><b>لا توجد ملاحظات جديدة</b><small>استمتع بيومك في العيادة</small></div>
            ) : (
              <ul className="note-list">
                {d?.notes.map((n) => (
                  <li key={n.id} className={n.done ? 'done' : ''}>
                    <input type="checkbox" checked={!!n.done} onChange={() => void toggleNote(n)} aria-label="تم" />
                    <span>{n.title}</span>
                    {n.priority !== 'عادية' && <span className={`badge ${n.priority === 'عاجلة' ? 'danger' : 'warning'}`}>{n.priority}</span>}
                  </li>
                ))}
              </ul>
            )}
          </div>
          <div className="panel quick-panel">
            <div className="panel-head"><h3><Zap size={18} />إجراءات سريعة</h3></div>
            <div className="quick-grid">
              {quick.map((q) => <button key={q.label} className={`quick ${q.cls}`} onClick={() => nav(q.to)}><q.icon size={24} />{q.label}</button>)}
            </div>
          </div>
        </div>
      </section>
    </div>
  );
}
