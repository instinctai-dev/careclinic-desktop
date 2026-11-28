import { useState, type FormEvent } from 'react';
import { useAuth } from '../lib/auth';
import { useI18n } from '../i18n';
import { Logo } from '../ui';
import { TextInput } from '../ui';

export default function Login() {
  const { t } = useI18n();
  const { login } = useAuth();
  const [username, setU] = useState('');
  const [password, setP] = useState('');
  const [error, setError] = useState('');
  const submit = async (e: FormEvent) => {
    e.preventDefault();
    setError('');
    try { await login(username, password); } catch (err) { setError((err as Error).message); }
  };
  return (
    <div className="login-wrap">
      <form className="card login-card" onSubmit={submit}>
        <div className="login-brand"><Logo size={34} />CareClinic</div>
        <h3 style={{ marginTop: 0, textAlign: 'center' }}>{t('auth.title')}</h3>
        <TextInput label={t('auth.username')} value={username} onChange={(e) => setU(e.target.value)} autoFocus />
        <TextInput label={t('auth.password')} type="password" value={password} onChange={(e) => setP(e.target.value)} error={error} />
        <button className="btn primary" style={{ width: '100%', justifyContent: 'center' }} type="submit">{t('auth.submit')}</button>
        <p className="hint">{t('auth.defaultHint')}</p>
      </form>
    </div>
  );
}
