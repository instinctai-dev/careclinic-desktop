import { useEffect, useState } from 'react';
import { Link } from 'react-router-dom';
import { call } from '../lib/api';
import { useAuth } from '../lib/auth';
import { useTheme, type ThemeMode } from '../lib/theme';
import { SelectInput, TextInput, useToast } from '../ui';

export default function Settings() {
  const { mode, setMode } = useTheme();
  const { hasRole, logout } = useAuth();
  const toast = useToast();
  const [s, setS] = useState({ clinicName: 'CareClinic', clinicPhone: '', clinicAddress: '', currency: 'ج.م', receiptFooter: '' });
  const [version, setVersion] = useState('');
  useEffect(() => {
    void call<Record<string, string>>('settings:get').then((r) => setS((p) => ({ ...p, ...r })));
    void call<{ version: string }>('app:info').then((r) => setVersion(r.version));
  }, []);
  const run = async (fn: () => Promise<unknown>, ok: string) => { try { await fn(); if (ok) toast.push(ok, 'success'); } catch (e) { toast.push((e as Error).message, 'error'); } };
  const saveClinic = () => run(() => call('settings:set', { ...s, companyName: s.clinicName }), 'تم حفظ بيانات العيادة');
  const backup = () => run(async () => { const p = await call<string | null>('backup:create'); if (p) toast.push(`تم حفظ النسخة في ${p}`, 'success'); }, '');
  const restore = async () => {
    if (!confirm('استبدال كل البيانات الحالية بالنسخة الاحتياطية؟ سيتم تسجيل الخروج.')) return;
    await run(async () => { const p = await call<string | null>('backup:restore'); if (p) { toast.push('تمت الاستعادة. سجّل الدخول من جديد.', 'success'); await logout(); } }, '');
  };
  const clearData = async () => {
    if (!confirm('حذف كل بيانات العيادة (المرضى والمواعيد والسجلات والأدوية والأطباء)؟ يُنصح بأخذ نسخة احتياطية أولا. لا يمكن التراجع.')) return;
    await run(() => call('clinic:clearData'), 'تم حذف بيانات العيادة');
  };
  const loadDemo = () => run(() => call('clinic:loadDemo'), 'تم تحميل البيانات التجريبية');
  return (
    <>
      <div className="page-head"><div><h1>الإعدادات</h1><div className="sub">بيانات العيادة والمظهر والنسخ الاحتياطي</div></div></div>
      <div className="grid-2">
        {hasRole('admin', 'manager') && (
          <div className="card">
            <h3>بيانات العيادة</h3>
            <TextInput label="اسم العيادة" value={s.clinicName} onChange={(e) => setS({ ...s, clinicName: e.target.value })} />
            <div className="form-grid">
              <TextInput label="هاتف العيادة" dir="ltr" style={{ textAlign: 'right' }} value={s.clinicPhone} onChange={(e) => setS({ ...s, clinicPhone: e.target.value })} />
              <TextInput label="رمز العملة" value={s.currency} onChange={(e) => setS({ ...s, currency: e.target.value })} />
            </div>
            <TextInput label="العنوان" value={s.clinicAddress} onChange={(e) => setS({ ...s, clinicAddress: e.target.value })} />
            <TextInput label="تذييل الروشتة المطبوعة" value={s.receiptFooter} onChange={(e) => setS({ ...s, receiptFooter: e.target.value })} />
            <button className="btn primary" onClick={() => void saveClinic()}>حفظ</button>
          </div>
        )}
        <div className="card">
          <h3>المظهر</h3>
          <SelectInput label="المظهر" value={mode} onChange={(e) => setMode(e.target.value as ThemeMode)} options={[{ value: 'light', label: 'فاتح' }, { value: 'dark', label: 'داكن' }, { value: 'system', label: 'حسب النظام' }]} />
          {hasRole('admin') && <p><Link to="/users">إدارة المستخدمين وصلاحياتهم</Link></p>}
          <p className="hint">الإصدار {version}. البيانات محفوظة على هذا الجهاز فقط (SQLite) ولا يلزم اتصال بالإنترنت.</p>
        </div>
        {hasRole('admin') && (
          <div className="card">
            <h3>النسخ الاحتياطي والاستعادة</h3>
            <p className="hint">احفظ نسخة من قاعدة البيانات أو استعدها. الاستعادة تستبدل كل البيانات وتسجّل الخروج.</p>
            <div className="row-gap"><button className="btn primary" onClick={() => void backup()}>إنشاء نسخة احتياطية</button><button className="btn danger" onClick={() => void restore()}>استعادة نسخة</button></div>
          </div>
        )}
        {hasRole('admin') && (
          <div className="card">
            <h3>إدارة البيانات</h3>
            <p className="hint">عند أول تشغيل تُحمّل بيانات تجريبية لاستعراض البرنامج. احذفها قبل البدء بالعمل الفعلي.</p>
            <div className="row-gap"><button className="btn danger" onClick={() => void clearData()}>حذف كل بيانات العيادة</button><button className="btn" onClick={() => void loadDemo()}>تحميل بيانات تجريبية</button></div>
          </div>
        )}
      </div>
    </>
  );
}
