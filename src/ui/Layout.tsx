import { useEffect, useRef, useState, type ReactNode } from 'react';
import { NavLink, Outlet, useLocation, useNavigate } from 'react-router-dom';
import { Bell, CalendarDays, ChevronDown, FlaskConical, HeartPulse, Home, LineChart, LogOut, Mail, Pill, Search, Settings, Stethoscope, StickyNote, UserCog, Users, FileText, KeyRound, type LucideIcon } from 'lucide-react';
import { useAuth } from '../lib/auth';
import { useI18n, type Key } from '../i18n';
import { useToast } from './Toast';
import { Modal } from './Modal';
import { TextInput } from './Form';
import { Avatar } from './Clinic';
import { call } from '../lib/api';
import { fmtClock, fmtLongDate } from '../lib/format';

export interface NavItem { to: string; label: string; icon: LucideIcon; roles?: ('admin' | 'manager' | 'user')[] }

/** Sidebar items, in the order of the design. */
export const NAV: NavItem[] = [
  { to: '/', label: 'الرئيسية', icon: Home },
  { to: '/appointments', label: 'المواعيد', icon: CalendarDays },
  { to: '/patients', label: 'المرضى', icon: Users },
  { to: '/doctors', label: 'الأطباء', icon: UserCog },
  { to: '/records', label: 'السجلات الطبية', icon: FileText },
  { to: '/notes', label: 'الملاحظات الطبية', icon: StickyNote },
  { to: '/medicines', label: 'الأدوية', icon: Pill },
  { to: '/lab', label: 'المختبر', icon: FlaskConical },
  { to: '/reports', label: 'التقارير', icon: LineChart },
  { to: '/settings', label: 'الإعدادات', icon: Settings }
];

function useOutside(cb: () => void) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const h = (e: MouseEvent) => { if (!ref.current?.contains(e.target as Node)) cb(); };
    document.addEventListener('mousedown', h);
    return () => document.removeEventListener('mousedown', h);
  });
  return ref;
}

export function Logo({ size = 36 }: { size?: number }) {
  return <HeartPulse size={size} strokeWidth={2.2} />;
}

export function Sidebar() {
  return (
    <aside className="sidebar">
      <div className="brand">
        <span className="logo"><Logo size={40} /></span>
        <div><div className="b-name">CareClinic</div><div className="b-sub">إدارة العيادات الطبية</div></div>
      </div>
      <nav className="nav">
        {NAV.map((n) => (
          <NavLink key={n.to} to={n.to} end={n.to === '/'} className={({ isActive }) => (isActive ? 'active' : '')}>
            <n.icon size={20} /><span>{n.label}</span>
          </NavLink>
        ))}
      </nav>
      <div className="side-card" aria-hidden="true">
        <Stethoscope className="steth" size={46} strokeWidth={1.6} />
        <div>صحة أفضل ..<br />لحياة أفضل</div>
        <svg className="ecg" viewBox="0 0 200 20" height="16" preserveAspectRatio="none"><polyline fill="none" stroke="#3b82f6" strokeWidth="1.5" points="0,10 60,10 70,10 76,2 82,18 88,10 200,10" /></svg>
      </div>
    </aside>
  );
}

export function ChangePasswordModal({ onClose, forced }: { onClose: () => void; forced?: boolean }) {
  const { t } = useI18n();
  const { refresh } = useAuth();
  const toast = useToast();
  const [oldPassword, setOld] = useState('');
  const [newPassword, setNew] = useState('');
  const save = async () => {
    try { await call('auth:changePassword', { oldPassword, newPassword }); await refresh(); toast.push(t('common.saved'), 'success'); onClose(); }
    catch (e) { toast.push((e as Error).message, 'error'); }
  };
  return (
    <Modal title={t('auth.changeTitle')} onClose={forced ? () => undefined : onClose}
      footer={<><button className="btn primary" onClick={save}>{t('common.save')}</button>{!forced && <button className="btn" onClick={onClose}>{t('common.cancel')}</button>}</>}>
      {forced && <p className="hint">{t('auth.mustChange')}</p>}
      <TextInput label={t('auth.old')} type="password" value={oldPassword} onChange={(e) => setOld(e.target.value)} autoFocus />
      <TextInput label={t('auth.new')} type="password" value={newPassword} onChange={(e) => setNew(e.target.value)} />
    </Modal>
  );
}

interface SearchRes { patients: { id: number; name: string; phone: string | null }[]; doctors: { id: number; name: string; specialty: string }[]; medicines: { id: number; name: string; stock: number }[] }
interface Notif { alerts: { id: string; tone: 'danger' | 'warning' | 'info' | 'success'; text: string; to: string }[]; mail: { id: number; patient_name: string; test_name: string; date: string }[] }

export function Topbar() {
  const { t } = useI18n();
  const { user, logout } = useAuth();
  const nav = useNavigate();
  const loc = useLocation();
  const [q, setQ] = useState('');
  const [res, setRes] = useState<SearchRes | null>(null);
  const [notif, setNotif] = useState<Notif>({ alerts: [], mail: [] });
  const [open, setOpen] = useState<'' | 'bell' | 'mail' | 'user' | 'search'>('');
  const [pw, setPw] = useState(false);
  const [now, setNow] = useState(new Date());
  const ref = useOutside(() => setOpen(''));

  useEffect(() => { const h = setInterval(() => setNow(new Date()), 20000); return () => clearInterval(h); }, []);
  useEffect(() => {
    let alive = true;
    const load = () => { void call<Notif>('clinic:notifications').then((r) => alive && setNotif(r)).catch(() => undefined); };
    load();
    const h = setInterval(load, 60000);
    return () => { alive = false; clearInterval(h); };
  }, [loc.pathname]);
  useEffect(() => {
    if (!q.trim()) { setRes(null); return; }
    const h = setTimeout(() => { void call<SearchRes>('clinic:search', { q }).then(setRes).catch(() => undefined); }, 150);
    return () => clearTimeout(h);
  }, [q]);

  const go = (to: string) => { setOpen(''); setQ(''); setRes(null); nav(to); };
  const none = !res || (!res.patients.length && !res.doctors.length && !res.medicines.length);
  return (
    <header className="topbar" ref={ref}>
      <div className="menu-wrap">
        <button className="userbtn" onClick={() => setOpen(open === 'user' ? '' : 'user')} aria-label="قائمة المستخدم">
          <Avatar name={user?.name ?? '؟'} size={40} />
          <span><div className="u-name">{user?.name}</div><div className="u-role">{user && t(`role.${user.role}` as Key)}</div></span>
          <ChevronDown size={16} />
        </button>
        {open === 'user' && (
          <div className="menu" style={{ insetInlineEnd: 'auto', insetInlineStart: 0 }}>
            <button onClick={() => { setOpen(''); nav('/settings'); }}><Settings size={16} />الإعدادات</button>
            <button onClick={() => { setOpen(''); setPw(true); }}><KeyRound size={16} />{t('topbar.profile')}</button>
            <button onClick={() => void logout()}><LogOut size={16} />{t('topbar.logout')}</button>
          </div>
        )}
      </div>

      <div className="menu-wrap">
        <button className="icon-btn" onClick={() => setOpen(open === 'mail' ? '' : 'mail')} aria-label="نتائج التحاليل الجاهزة">
          <Mail size={18} />{notif.mail.length > 0 && <span className="dot">{notif.mail.length}</span>}
        </button>
        {open === 'mail' && (
          <div className="menu" style={{ minWidth: 300, insetInlineEnd: 'auto', insetInlineStart: 0 }}>
            <div className="menu-head">نتائج تحاليل جاهزة (آخر 3 أيام)</div>
            {notif.mail.length === 0 && <div className="menu-head">لا توجد نتائج جديدة</div>}
            {notif.mail.map((m) => <button key={m.id} onClick={() => go('/lab')}><FlaskConical size={15} /><span>{m.patient_name}</span><span className="hint" style={{ marginInlineStart: 'auto' }}>{m.test_name}</span></button>)}
          </div>
        )}
      </div>
      <div className="menu-wrap">
        <button className="icon-btn" onClick={() => setOpen(open === 'bell' ? '' : 'bell')} aria-label={t('topbar.notifications')}>
          <Bell size={18} />{notif.alerts.length > 0 && <span className="dot">{notif.alerts.length}</span>}
        </button>
        {open === 'bell' && (
          <div className="menu" style={{ minWidth: 320, insetInlineEnd: 'auto', insetInlineStart: 0 }}>
            <div className="menu-head">{t('topbar.notifications')}</div>
            {notif.alerts.length === 0 && <div className="menu-head">{t('topbar.noNotifications')}</div>}
            {notif.alerts.map((a) => <button key={a.id} onClick={() => go(a.to)}><i className={`dotc ${a.tone}`} />{a.text}</button>)}
          </div>
        )}
      </div>

      <div className="search-wrap">
        <form className="search" onSubmit={(e) => { e.preventDefault(); if (res?.patients[0]) go(`/patients?q=${encodeURIComponent(q)}`); else go(`/patients?q=${encodeURIComponent(q)}`); }}>
          <input className="input" placeholder="ابحث عن مريض، طبيب، رقم هاتف ..." value={q}
            onFocus={() => setOpen('search')} onChange={(e) => { setQ(e.target.value); setOpen('search'); }} />
          <Search size={16} />
        </form>
        {open === 'search' && q.trim() && (
          <div className="search-results">
            {none && <div className="empty" style={{ padding: 14 }}>لا توجد نتائج</div>}
            {res && res.patients.length > 0 && <div className="grp">المرضى</div>}
            {res?.patients.map((p) => <button key={`p${p.id}`} onClick={() => go(`/patients?open=${p.id}`)}><Avatar name={p.name} size={26} />{p.name}<span className="sub">{p.phone ?? ''}</span></button>)}
            {res && res.doctors.length > 0 && <div className="grp">الأطباء</div>}
            {res?.doctors.map((d) => <button key={`d${d.id}`} onClick={() => go(`/doctors?q=${encodeURIComponent(d.name)}`)}><Avatar name={d.name} size={26} />{d.name}<span className="sub">{d.specialty}</span></button>)}
            {res && res.medicines.length > 0 && <div className="grp">الأدوية</div>}
            {res?.medicines.map((m) => <button key={`m${m.id}`} onClick={() => go(`/medicines?q=${encodeURIComponent(m.name)}`)}><Pill size={16} />{m.name}<span className="sub">المخزون {m.stock}</span></button>)}
          </div>
        )}
      </div>
      <div className="spacer" />
      <div className="clock">
        <CalendarDays size={20} />
        <span><b>{fmtLongDate(now)}</b>{fmtClock(now)}</span>
      </div>
      {pw && <ChangePasswordModal onClose={() => setPw(false)} />}
    </header>
  );
}

export function AppLayout(): ReactNode {
  const { user } = useAuth();
  return (
    <div className="layout">
      <Sidebar />
      <div className="main">
        <Topbar />
        <main className="content"><Outlet /></main>
      </div>
      {user?.mustChangePassword && <ChangePasswordModal forced onClose={() => undefined} />}
    </div>
  );
}
