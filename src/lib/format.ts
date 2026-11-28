/* eslint-disable @typescript-eslint/no-unused-vars */
const LATN = 'ar-EG-u-nu-latn';
export const fmtNumber = (n: number, _locale?: string) => new Intl.NumberFormat(LATN).format(n);
export const fmtMoney = (n: number, _locale?: string, currency = 'ج.م') => `${new Intl.NumberFormat(LATN, { maximumFractionDigits: 2 }).format(n)} ${currency}`;
const parse = (s: string) => (/^\d{4}-\d{2}-\d{2}$/.test(s) ? new Date(s + 'T00:00:00') : new Date(s.includes('T') ? s : s.replace(' ', 'T')));
export const fmtDate = (s: string | null | undefined, _locale?: string) => {
  if (!s) return '';
  const d = parse(s);
  return isNaN(d.getTime()) ? s : d.toLocaleDateString(LATN, { day: 'numeric', month: 'short', year: 'numeric' });
};
export const fmtLongDate = (d: Date) => d.toLocaleDateString(LATN, { weekday: 'long', day: 'numeric', month: 'long', year: 'numeric' });
export const fmtClock = (d: Date) => d.toLocaleTimeString(LATN, { hour: 'numeric', minute: '2-digit', hour12: true }).replace('ص', 'صباحا').replace('م', 'مساء');
/** 24h "HH:MM" -> "10:30 ص" like the design. */
export const fmtTime = (t: string) => {
  const [h, m] = t.split(':').map(Number);
  return `${h % 12 === 0 ? 12 : h % 12}:${String(m).padStart(2, '0')} ${h < 12 ? 'ص' : 'م'}`;
};
export const todayIso = () => { const d = new Date(); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const addDaysIso = (iso: string, n: number) => { const d = new Date(iso + 'T00:00:00'); d.setDate(d.getDate() + n); return `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, '0')}-${String(d.getDate()).padStart(2, '0')}`; };
export const ageOf = (birth: string | null | undefined) => {
  if (!birth) return null;
  const b = new Date(birth + 'T00:00:00'); const now = new Date();
  let a = now.getFullYear() - b.getFullYear();
  if (now.getMonth() < b.getMonth() || (now.getMonth() === b.getMonth() && now.getDate() < b.getDate())) a--;
  return a >= 0 ? a : null;
};
