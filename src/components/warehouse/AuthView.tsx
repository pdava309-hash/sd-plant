import React, { useState } from 'react';
import {
  Warehouse,
  ShieldCheck,
  UserCheck,
  User,
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  ArrowLeft,
} from 'lucide-react';
import { Button } from '../ui/Button';
import { ThemeToggle } from '../ui/ThemeToggle';
import type { Profile, UserRole } from '../../types/database';
import { warehouseService } from '../../lib/supabase/warehouseService';
import { ROLE_DESCRIPTION, ROLE_LABEL, ROLE_ORDER, ROLE_SHORT_LABEL } from '../../lib/roles';

interface AuthViewProps {
  onAuthenticated: (profile: Profile) => void;
  /** Dibuka dari tautan reset password di email: tampilkan form password baru. */
  recoveryMode?: boolean;
  onRecoveryDone?: () => void;
}

type AuthMode = 'login' | 'register' | 'forgot';

const PORTAL_ICON: Record<UserRole, React.ReactNode> = {
  admin: <ShieldCheck className="w-4 h-4" />,
  staff: <UserCheck className="w-4 h-4" />,
  karyawan: <User className="w-4 h-4" />,
};

const FIELD =
  'w-full min-h-[46px] px-3.5 text-sm text-slate-900 dark:text-slate-100 bg-white dark:bg-[#12233A] border border-slate-300 dark:border-[#2A3B54] rounded-lg placeholder:text-slate-400 dark:placeholder:text-slate-500 transition-colors hover:border-slate-400 dark:hover:border-slate-500 focus:outline-none focus:border-blue-600 dark:focus:border-blue-400 focus:ring-4 focus:ring-blue-600/10 dark:focus:ring-blue-400/20';
const LABEL = 'block text-xs font-medium text-slate-700 dark:text-slate-300 mb-1.5';

function PasswordField({
  value,
  onChange,
  placeholder,
  autoComplete,
}: {
  value: string;
  onChange: (v: string) => void;
  placeholder?: string;
  autoComplete?: string;
}) {
  const [visible, setVisible] = useState(false);
  return (
    <div className="relative">
      <input
        type={visible ? 'text' : 'password'}
        required
        value={value}
        autoComplete={autoComplete}
        onChange={(e) => onChange(e.target.value)}
        placeholder={placeholder}
        className={`${FIELD} pr-10`}
      />
      <button
        type="button"
        onClick={() => setVisible((v) => !v)}
        aria-label={visible ? 'Sembunyikan kata sandi' : 'Tampilkan kata sandi'}
        className="absolute right-0 top-0 h-full w-10 flex items-center justify-center text-slate-400 dark:text-slate-500 hover:text-slate-600 dark:text-slate-500 dark:hover:text-slate-200 cursor-pointer"
      >
        {visible ? <EyeOff className="w-4 h-4" /> : <Eye className="w-4 h-4" />}
      </button>
    </div>
  );
}

export function AuthView({ onAuthenticated, recoveryMode = false, onRecoveryDone }: AuthViewProps) {
  const [mode, setMode] = useState<AuthMode>('login');
  const [portal, setPortal] = useState<UserRole>('karyawan');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [fullName, setFullName] = useState('');
  const [department, setDepartment] = useState('');
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);

  const isLive = warehouseService.isLiveSupabase();

  const switchMode = (next: AuthMode) => {
    setMode(next);
    setError(null);
    setNotice(null);
    setPassword('');
    setConfirmPassword('');
  };

  const handleLogin = async () => {
    if (!email.trim() || !email.includes('@')) {
      setError('Masukkan alamat email yang valid.');
      return;
    }
    if (password.length < 6) {
      setError('Kata sandi minimal 6 karakter.');
      return;
    }
    const profile = await warehouseService.signIn(email, password, portal);
    onAuthenticated(profile);
  };

  const handleRegister = async () => {
    if (fullName.trim().length < 2) {
      setError('Nama lengkap wajib diisi.');
      return;
    }
    if (!email.trim() || !email.includes('@')) {
      setError('Masukkan alamat email yang valid.');
      return;
    }
    if (password.length < 6) {
      setError('Kata sandi minimal 6 karakter.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Konfirmasi kata sandi tidak sama.');
      return;
    }
    const profile = await warehouseService.register({
      email,
      password,
      full_name: fullName,
      department: department.trim() || undefined,
    });
    onAuthenticated(profile);
  };

  const handleForgot = async () => {
    if (!email.trim() || !email.includes('@')) {
      setError('Masukkan alamat email yang valid.');
      return;
    }
    await warehouseService.requestPasswordReset(email);
    setNotice(
      isLive
        ? 'Jika email terdaftar, tautan untuk mengatur ulang kata sandi sudah dikirim. Periksa kotak masuk atau folder spam.'
        : 'Mode pratinjau: email tidak benar-benar dikirim. Pada mode Supabase, tautan reset akan dikirim ke email ini.'
    );
  };

  const handleRecovery = async () => {
    if (password.length < 6) {
      setError('Kata sandi baru minimal 6 karakter.');
      return;
    }
    if (password !== confirmPassword) {
      setError('Konfirmasi kata sandi tidak sama.');
      return;
    }
    await warehouseService.updatePassword(password);
    onRecoveryDone?.();
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);
    setLoading(true);
    try {
      if (recoveryMode) await handleRecovery();
      else if (mode === 'login') await handleLogin();
      else if (mode === 'register') await handleRegister();
      else await handleForgot();
    } catch (err) {
      setError(err instanceof Error ? err.message : 'Proses gagal. Silakan coba lagi.');
    } finally {
      setLoading(false);
    }
  };

  const handleDemoLogin = async (demoRole: UserRole) => {
    setLoading(true);
    setError(null);
    try {
      const profile = await warehouseService.signInWithDemoRole(demoRole);
      onAuthenticated(profile);
    } finally {
      setLoading(false);
    }
  };

  const title = recoveryMode
    ? 'Atur Kata Sandi Baru'
    : mode === 'login'
    ? 'Masuk ke Sistem'
    : mode === 'register'
    ? 'Daftar Akun Karyawan'
    : 'Lupa Kata Sandi';

  const subtitle = recoveryMode
    ? 'Masukkan kata sandi baru untuk akun Anda.'
    : mode === 'login'
    ? 'Pilih portal sesuai level akun Anda.'
    : mode === 'register'
    ? 'Akun baru berlevel Karyawan. Admin dapat menaikkan level Anda.'
    : 'Masukkan email akun, kami kirimkan tautan untuk mengatur ulang.';

  // Tangga level di panel kiri menyorot level yang sedang dipakai
  const activeRole: UserRole = mode === 'register' ? 'karyawan' : portal;
  const ladderDim = recoveryMode || mode === 'forgot';

  return (
    <div className="min-h-screen bg-white dark:bg-[#0B1626] transition-colors duration-200 lg:grid lg:grid-cols-12">
      {/* Panel merek + tangga level (desktop) */}
      <aside className="hidden lg:flex lg:col-span-5 flex-col justify-between bg-[#0E2238] dark:bg-[#070F1B] text-white p-10 xl:p-14 transition-colors duration-200">
        <div className="flex items-center gap-2.5">
          <div className="w-9 h-9 rounded-lg bg-[#F5B83D] text-[#0E2238] flex items-center justify-center">
            <Warehouse className="w-5 h-5" />
          </div>
          <span className="text-sm font-semibold tracking-tight">LogiStock WMS</span>
        </div>

        <div className="space-y-10">
          <div className="space-y-3 max-w-sm">
            <h2 className="text-3xl xl:text-[2.5rem] font-semibold tracking-tight leading-[1.12]">
              Stok gudang yang selalu akurat.
            </h2>
            <p className="text-sm text-white/60 leading-relaxed">
              Catat material masuk dan keluar, pantau kartu stok, dan atur akses tim dalam satu
              sistem.
            </p>
          </div>

          <ol className="max-w-sm" aria-label="Level akses">
            {ROLE_ORDER.map((r, i) => {
              const active = !ladderDim && activeRole === r;
              return (
                <li key={r} className="relative pl-8 pb-7 last:pb-0">
                  {i < ROLE_ORDER.length - 1 && (
                    <span className="absolute left-[6px] top-4 bottom-0 w-px bg-white/15" />
                  )}
                  <span
                    className={`absolute left-0 top-1 w-[13px] h-[13px] rounded-full border-2 transition-colors duration-300 ${
                      active ? 'bg-[#F5B83D] border-[#F5B83D]' : 'border-white/30'
                    }`}
                  />
                  <p
                    className={`text-sm font-semibold transition-colors duration-300 ${
                      active ? 'text-white' : 'text-white/45'
                    }`}
                  >
                    {ROLE_LABEL[r]}
                  </p>
                  <p
                    className={`text-xs mt-1 leading-snug transition-colors duration-300 ${
                      active ? 'text-white/70' : 'text-white/25'
                    }`}
                  >
                    {ROLE_DESCRIPTION[r]}
                  </p>
                </li>
              );
            })}
          </ol>
        </div>

        <p className="text-[11px] text-white/35">
          Akun Admin dan Staff diberikan oleh Admin Gudang.
        </p>
      </aside>

      {/* Panel form */}
      <div className="relative lg:col-span-7 flex items-center justify-center px-5 py-10 sm:px-8">
        <div className="absolute top-4 right-4 sm:top-6 sm:right-6">
          <ThemeToggle />
        </div>
        <div className="w-full max-w-[360px] space-y-6">
          {/* Merek (mobile) */}
          <div className="lg:hidden flex items-center gap-2.5">
            <div className="w-9 h-9 rounded-lg bg-[#0E2238] text-[#F5B83D] dark:bg-[#F5B83D] dark:text-[#0E2238] flex items-center justify-center">
              <Warehouse className="w-5 h-5" />
            </div>
            <span className="text-sm font-semibold text-slate-900 dark:text-slate-50 tracking-tight">
              LogiStock WMS
            </span>
          </div>

          <div className="space-y-1.5">
            {!recoveryMode && mode === 'login' && (
              <p className="text-xs font-semibold uppercase tracking-[0.14em] text-blue-600 dark:text-blue-400">
                Selamat datang
              </p>
            )}
            <h1 className="text-2xl font-semibold text-slate-900 dark:text-slate-50 tracking-tight">{title}</h1>
            <p className="text-sm text-slate-500 dark:text-slate-400">{subtitle}</p>
          </div>

          {/* Portal login */}
          {!recoveryMode && mode === 'login' && (
            <div className="space-y-2">
              <div role="tablist" aria-label="Portal login" className="grid grid-cols-3 gap-2">
                {ROLE_ORDER.map((r) => (
                  <button
                    key={r}
                    type="button"
                    role="tab"
                    aria-selected={portal === r}
                    onClick={() => {
                      setPortal(r);
                      setError(null);
                    }}
                    className={`min-h-[60px] rounded-lg border flex flex-col items-center justify-center gap-1 text-xs font-semibold transition-colors cursor-pointer focus:outline-none focus-visible:ring-4 focus-visible:ring-blue-600/15 ${
                      portal === r
                        ? 'border-blue-600 bg-blue-50 text-blue-700 dark:border-blue-400 dark:bg-[#16294A] dark:text-blue-200'
                        : 'border-slate-200 bg-white text-slate-500 dark:text-slate-400 hover:border-slate-300 hover:text-slate-800 dark:border-[#2A3B54] dark:bg-[#12233A] dark:text-slate-400 dark:hover:border-slate-500 dark:hover:text-slate-100'
                    }`}
                  >
                    {PORTAL_ICON[r]}
                    {ROLE_SHORT_LABEL[r]}
                  </button>
                ))}
              </div>
              <p className="lg:hidden text-xs text-slate-500 dark:text-slate-400">{ROLE_DESCRIPTION[portal]}</p>
            </div>
          )}

          {error && (
            <div
              role="alert"
              className="px-3.5 py-3 rounded-lg bg-red-50 border border-red-200 flex items-start gap-2.5 text-xs text-red-700 dark:bg-red-950/40 dark:border-red-900 dark:text-red-300"
            >
              <AlertCircle className="w-4 h-4 shrink-0 mt-px" />
              <span>{error}</span>
            </div>
          )}

          {notice && (
            <div
              role="status"
              className="px-3.5 py-3 rounded-lg bg-emerald-50 border border-emerald-200 flex items-start gap-2.5 text-xs text-emerald-800 dark:bg-emerald-950/40 dark:border-emerald-900 dark:text-emerald-300"
            >
              <CheckCircle2 className="w-4 h-4 shrink-0 mt-px" />
              <span>{notice}</span>
            </div>
          )}

          <form onSubmit={handleSubmit} className="space-y-4">
            {!recoveryMode && mode === 'register' && (
              <>
                <div>
                  <label className={LABEL}>Nama lengkap</label>
                  <input
                    type="text"
                    required
                    value={fullName}
                    onChange={(e) => setFullName(e.target.value)}
                    placeholder="Contoh: Andi Saputra"
                    className={FIELD}
                  />
                </div>
                <div>
                  <label className={LABEL}>Unit / divisi</label>
                  <input
                    type="text"
                    value={department}
                    onChange={(e) => setDepartment(e.target.value)}
                    placeholder="Contoh: Produksi Line A"
                    className={FIELD}
                  />
                </div>
              </>
            )}

            {!recoveryMode && (
              <div>
                <label className={LABEL}>Email</label>
                <input
                  type="email"
                  required
                  value={email}
                  autoComplete="email"
                  onChange={(e) => setEmail(e.target.value)}
                  placeholder="nama@perusahaan.co.id"
                  className={FIELD}
                />
              </div>
            )}

            {(recoveryMode || mode !== 'forgot') && (
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-xs font-medium text-slate-700 dark:text-slate-300">
                    {recoveryMode ? 'Kata sandi baru' : 'Kata sandi'}
                  </label>
                  {!recoveryMode && mode === 'login' && (
                    <button
                      type="button"
                      onClick={() => switchMode('forgot')}
                      className="text-xs font-medium text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 cursor-pointer"
                    >
                      Lupa kata sandi?
                    </button>
                  )}
                </div>
                <PasswordField
                  value={password}
                  onChange={setPassword}
                  placeholder="Minimal 6 karakter"
                  autoComplete={mode === 'login' && !recoveryMode ? 'current-password' : 'new-password'}
                />
              </div>
            )}

            {(recoveryMode || mode === 'register') && (
              <div>
                <label className={LABEL}>Ulangi kata sandi</label>
                <PasswordField
                  value={confirmPassword}
                  onChange={setConfirmPassword}
                  placeholder="Ketik ulang kata sandi"
                  autoComplete="new-password"
                />
              </div>
            )}

            <Button
              type="submit"
              variant="primary"
              className="w-full !min-h-[46px]"
              loading={loading}
              disabled={mode === 'forgot' && Boolean(notice) && !recoveryMode}
            >
              {recoveryMode
                ? 'Simpan kata sandi baru'
                : mode === 'login'
                ? `Masuk sebagai ${ROLE_LABEL[portal]}`
                : mode === 'register'
                ? 'Daftar'
                : 'Kirim tautan reset'}
            </Button>
          </form>

          {!recoveryMode && (
            <div className="text-center text-sm text-slate-500 dark:text-slate-400">
              {mode === 'login' && (
                <>
                  Belum punya akun?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('register')}
                    className="font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 cursor-pointer"
                  >
                    Daftar
                  </button>
                </>
              )}
              {mode === 'register' && (
                <>
                  Sudah punya akun?{' '}
                  <button
                    type="button"
                    onClick={() => switchMode('login')}
                    className="font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 cursor-pointer"
                  >
                    Masuk
                  </button>
                </>
              )}
              {mode === 'forgot' && (
                <button
                  type="button"
                  onClick={() => switchMode('login')}
                  className="inline-flex items-center gap-1.5 font-semibold text-blue-600 hover:text-blue-700 dark:text-blue-400 dark:hover:text-blue-300 cursor-pointer"
                >
                  <ArrowLeft className="w-4 h-4" />
                  Kembali ke halaman masuk
                </button>
              )}
            </div>
          )}

          {!isLive && !recoveryMode && mode === 'login' && (
            <div className="pt-5 border-t border-slate-100 dark:border-slate-800 space-y-2.5">
              <p className="text-xs text-slate-400 dark:text-slate-500 text-center">Akses cepat mode pratinjau</p>
              <div className="grid grid-cols-3 gap-2">
                {ROLE_ORDER.map((r) => (
                  <Button
                    key={r}
                    variant="secondary"
                    size="sm"
                    onClick={() => handleDemoLogin(r)}
                    disabled={loading}
                  >
                    {ROLE_SHORT_LABEL[r]}
                  </Button>
                ))}
              </div>
            </div>
          )}
        </div>
      </div>
    </div>
  );
}