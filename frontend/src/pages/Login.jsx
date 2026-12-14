import {useEffect, useState } from 'react';
import { Navigate, useNavigate } from 'react-router-dom';
import { useAuth } from '../context/AuthContext';
import { errMsg } from '../services/api';
import { focusFirstError, rules, validate } from '../utils/validate';
import Field from '../components/Field';
import PasswordInput from '../components/PasswordInput';
import NipInput from '../components/NipInput';
import { btnPrimary } from '../utils/ui';

// Blok identitas instansi: logo besar di kiri, tiga baris nama instansi di kanannya
function Instansi({ compact = false, light = true }) {
  const main = light ? 'text-white' : 'text-slate-900';
  const sub = light ? 'text-slate-300' : 'text-slate-600';
  return (
    <div className="flex items-center gap-4">
      <img
        src="/logo-kementan.svg"
        alt="Logo Kementerian Pertanian"
        className={`shrink-0 ${compact ? 'h-14 w-14' : 'h-[76px] w-[76px]'}`}
      />
      <div className="min-w-0">
        <p className={`font-bold leading-snug ${main} ${compact ? 'text-sm' : 'text-[17px]'}`}>
          Pusat Perakitan dan Modernisasi Pertanian Perkebunan
        </p>
        <p className={`mt-0.5 leading-snug ${sub} ${compact ? 'text-xs' : 'text-sm'}`}>
          Badan Perakitan dan Modernisasi Pertanian
        </p>
        <p className={`leading-snug ${sub} ${compact ? 'text-xs' : 'text-sm'}`}>Kementerian Pertanian</p>
      </div>
    </div>
  );
}

export default function Login() {
  const { user, login } = useAuth();
  const navigate = useNavigate();
  const [nip, setNip] = useState('');
  const [password, setPassword] = useState('');
  const [fieldErrors, setFieldErrors] = useState({});
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);
  const [slow, setSlow] = useState(false);

  // Bangunkan backend (SnapDeploy tidur bila lama tidak dipakai) selagi pengguna mengisi form
  useEffect(() => {
    const api = import.meta.env.VITE_API_URL || '/api';
    const root = api.replace(/\/api\/?$/, '');
    fetch(`${root}/health`, { mode: 'no-cors' }).catch(() => {});
  }, []);

  // Beri tahu pengguna kalau login lebih lama dari biasanya
  useEffect(() => {
    if (!busy) return setSlow(false);
    const t = setTimeout(() => setSlow(true), 4000);
    return () => clearTimeout(t);
  }, [busy]);

  if (user) return <Navigate to="/" replace />;

  const clearField = (key) => setFieldErrors((errs) => (errs[key] ? { ...errs, [key]: '' } : errs));

  const submit = async (e) => {
    e.preventDefault();
    setError('');

    const found = validate(
      { nip, password },
      {
        nip: [rules.required('Username'), rules.nip()],
        password: [rules.required('Password')],
      }
    );
    setFieldErrors(found);
    if (Object.keys(found).length) return focusFirstError(e.currentTarget, found);

    setBusy(true);
    try {
      await login(nip, password);
      navigate('/');
    } catch (err) {
      setError(errMsg(err));
    } finally {
      setBusy(false);
    }
  };

  return (
    <div className="grid min-h-screen lg:grid-cols-2">
      <div
        className="relative hidden flex-col justify-between overflow-hidden bg-slate-900 p-12 lg:flex"
        style={{
          backgroundImage:
            'radial-gradient(circle at 85% 12%, rgba(251,191,36,0.16), transparent 42%), radial-gradient(circle at 10% 95%, rgba(148,163,184,0.12), transparent 45%)',
        }}
      >
        <Instansi />

        <div>
          <p className="text-sm font-semibold uppercase tracking-[0.2em] text-amber-400">Selamat Datang di</p>
          <h1 className="mt-3 text-6xl font-extrabold tracking-tight text-white">SIMORA-BUN</h1>
          <div className="mt-5 h-1 w-16 rounded-full bg-amber-400" />
          <p className="mt-5 max-w-md text-xl font-medium leading-snug text-slate-200">
            Sistem Monitoring Realisasi Anggaran Lingkup BRMP Perkebunan
          </p>
        </div>

        <p className="text-xs text-slate-500">SIMORA-BUN</p>
      </div>

      <div className="flex items-center justify-center p-6">
        <div className="w-full max-w-sm">
          <div className="mb-8 lg:hidden">
            <Instansi compact light={false} />
            <h1 className="mt-6 text-3xl font-extrabold tracking-tight text-slate-900">SIMORA-BUN</h1>
            <p className="mt-1 text-sm text-slate-500">Sistem Monitoring Realisasi Anggaran Lingkup BRMP Perkebunan</p>
          </div>

          <form onSubmit={submit} noValidate className="space-y-5">
            <div>
              <h2 className="text-2xl font-bold text-slate-900">Masuk</h2>
              <p className="mt-1 text-sm text-slate-500">Masuk ke akun anda.</p>
            </div>

            {error && <div role="alert" className="rounded-lg bg-red-50 px-4 py-3 text-sm text-red-700">{error}</div>}

            <Field label="Username" error={fieldErrors.nip}>
              <NipInput
                name="nip"
                autoComplete="username"
                placeholder="Masukkan Username"
                invalid={Boolean(fieldErrors.nip)}
                value={nip}
                onChange={(v) => {
                  setNip(v);
                  clearField('nip');
                }}
              />
            </Field>

            <Field label="Password" error={fieldErrors.password}>
              <PasswordInput
                name="password"
                autoComplete="current-password"
                placeholder="Masukkan Password"
                invalid={Boolean(fieldErrors.password)}
                value={password}
                onChange={(e) => {
                  setPassword(e.target.value);
                  clearField('password');
                }}
              />
            </Field>

            <button className={`${btnPrimary} w-full`} disabled={busy}>
              {busy ? (slow ? 'Menunggu server aktif, mohon tunggu…' : 'Memproses…') : 'Login'}
            </button>
          </form>
        </div>
      </div>
    </div>
  );
}