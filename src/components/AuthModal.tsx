import { useEffect, useState } from 'react';
import {
  AlertCircle,
  CheckCircle2,
  Eye,
  EyeOff,
  KeyRound,
  LogIn,
  ShieldCheck,
  UserPlus,
  X,
} from 'lucide-react';
import type { AuthModalMode, UserAccount } from '../types/gplx';
import {
  changeAccountPassword,
  findAccountByUsername,
  loginAccount,
  registerAccount,
  resetAccountPassword,
} from '../utils/auth';

interface AuthModalProps {
  open: boolean;
  initialMode: AuthModalMode;
  currentUser: UserAccount | null;
  hasGuestProgress: boolean;
  onClose: () => void;
  onAuthSuccess: (user: UserAccount, migrateGuest: boolean) => void;
}

export function AuthModal({
  open,
  initialMode,
  currentUser,
  hasGuestProgress,
  onClose,
  onAuthSuccess,
}: AuthModalProps) {
  const [mode, setMode] = useState<AuthModalMode>(initialMode);
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [currentPassword, setCurrentPassword] = useState('');
  const [recoveryHint, setRecoveryHint] = useState('');
  const [migrateGuest, setMigrateGuest] = useState(true);

  const [showPw, setShowPw] = useState(false);
  const [showConfirmPw, setShowConfirmPw] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [successMsg, setSuccessMsg] = useState<string | null>(null);

  // Forgot password multi-step state
  const [forgotStep, setForgotStep] = useState<1 | 2 | 3>(1);
  const [forgotFoundUser, setForgotFoundUser] = useState<{
    username: string;
    hasRecoveryHint: boolean;
  } | null>(null);
  const [bypassHint, setBypassHint] = useState(false);

  useEffect(() => {
    if (!open) return;
    setMode(initialMode);
    setError(null);
    setSuccessMsg(null);
    setPassword('');
    setConfirmPassword('');
    setCurrentPassword('');
    setRecoveryHint('');
    setShowPw(false);
    setShowConfirmPw(false);
    setForgotStep(1);
    setForgotFoundUser(null);
    setBypassHint(false);
    setMigrateGuest(hasGuestProgress);
    if (initialMode !== 'change-password') {
      setUsername('');
    }
    document.body.style.overflow = 'hidden';
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', onKey);
    return () => {
      document.body.style.overflow = '';
      window.removeEventListener('keydown', onKey);
    };
  }, [open, initialMode, hasGuestProgress, onClose]);

  if (!open) return null;

  const switchMode = (next: AuthModalMode) => {
    setMode(next);
    setError(null);
    setSuccessMsg(null);
    setPassword('');
    setConfirmPassword('');
    setCurrentPassword('');
    setForgotStep(1);
    setForgotFoundUser(null);
    setBypassHint(false);
  };

  const handleLogin = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = loginAccount({ username, password });
    if (!res.ok || !res.user) {
      setError(res.error ?? 'Đăng nhập thất bại.');
      return;
    }
    onAuthSuccess(res.user, false);
    onClose();
  };

  const handleRegister = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const res = registerAccount({
      username,
      password,
      confirmPassword,
      recoveryHint,
    });
    if (!res.ok || !res.user) {
      setError(res.error ?? 'Đăng ký thất bại.');
      return;
    }
    onAuthSuccess(res.user, hasGuestProgress && migrateGuest);
    onClose();
  };

  const handleForgotFind = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    const info = findAccountByUsername(username);
    if (!info.username) {
      setError('Vui lòng nhập tên đăng nhập cần khôi phục.');
      return;
    }
    if (!info.exists) {
      setError(`Không tìm thấy tài khoản "${info.username}" trên thiết bị này.`);
      return;
    }
    setForgotFoundUser({ username: info.username, hasRecoveryHint: info.hasRecoveryHint });
    setForgotStep(2);
    setBypassHint(!info.hasRecoveryHint);
  };

  const handleForgotReset = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!forgotFoundUser) return;
    const res = resetAccountPassword({
      username: forgotFoundUser.username,
      newPassword: password,
      confirmPassword,
      recoveryHint,
      bypassHint,
    });
    if (!res.ok || !res.user) {
      setError(res.error ?? 'Không thể đặt lại mật khẩu.');
      return;
    }
    setSuccessMsg(
      `Đã đặt lại mật khẩu cho "${res.user.username}". Bạn có thể đăng nhập ngay bây giờ.`,
    );
    setForgotStep(3);
  };

  const handleChangePassword = (e: React.FormEvent) => {
    e.preventDefault();
    setError(null);
    if (!currentUser) return;
    const res = changeAccountPassword({
      usernameKey: currentUser.usernameKey,
      currentPassword,
      newPassword: password,
      confirmPassword,
    });
    if (!res.ok || !res.user) {
      setError(res.error ?? 'Đổi mật khẩu thất bại.');
      return;
    }
    setSuccessMsg('Đổi mật khẩu thành công!');
    setCurrentPassword('');
    setPassword('');
    setConfirmPassword('');
  };

  const isChangeMode = mode === 'change-password' && Boolean(currentUser);

  return (
    <div
      className="fixed inset-0 z-50 flex items-end justify-center bg-slate-950/65 p-0 backdrop-blur-xs animate-fade-in sm:items-center sm:p-4"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Quản lý tài khoản"
    >
      <div
        className="slim-scroll relative max-h-[92dvh] w-full overflow-y-auto rounded-t-3xl bg-white shadow-2xl sm:max-w-md sm:rounded-3xl"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="sticky top-0 z-10 flex items-center justify-between border-b border-slate-100 bg-gradient-to-r from-[#0f2942] to-[#1a4d80] px-5 py-4 text-white">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-xl bg-amber-400/20 text-amber-300 ring-1 ring-amber-300/40">
              {isChangeMode ? (
                <KeyRound className="h-5 w-5" />
              ) : (
                <ShieldCheck className="h-5 w-5" />
              )}
            </div>
            <div>
              <h2 className="text-base font-extrabold leading-tight">
                {isChangeMode ? 'Đổi mật khẩu' : 'Tài khoản học viên'}
              </h2>
              <p className="text-[11px] text-slate-200">
                {isChangeMode
                  ? `Tài khoản: ${currentUser?.username}`
                  : 'Lưu riêng lịch sử thi & tiến độ trên thiết bị'}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="flex h-9 w-9 cursor-pointer items-center justify-center rounded-full bg-white/10 text-white transition hover:bg-white/20"
            aria-label="Đóng cửa sổ"
          >
            <X className="h-5 w-5" />
          </button>
        </div>

        <div className="p-5 pb-[max(1.25rem,env(safe-area-inset-bottom))]">
          {/* Mode Tabs */}
          {!isChangeMode && (
            <div className="mb-5 grid grid-cols-3 gap-1 rounded-2xl bg-slate-100 p-1">
              {(
                [
                  ['login', 'Đăng nhập', LogIn],
                  ['register', 'Đăng ký', UserPlus],
                  ['forgot', 'Quên MK', KeyRound],
                ] as Array<[AuthModalMode, string, typeof LogIn]>
              ).map(([id, label, Icon]) => (
                <button
                  key={id}
                  type="button"
                  onClick={() => switchMode(id)}
                  className={`flex min-h-[42px] cursor-pointer items-center justify-center gap-1.5 rounded-xl px-2 text-xs font-bold whitespace-nowrap transition ${
                    mode === id
                      ? 'bg-white text-[#0f2942] shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  <Icon className="h-3.5 w-3.5 shrink-0" />
                  <span>{label}</span>
                </button>
              ))}
            </div>
          )}

          {/* Error / Success banners */}
          {error && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-red-200 bg-red-50 px-3.5 py-2.5 text-sm text-red-800">
              <AlertCircle className="mt-0.5 h-4 w-4 shrink-0 text-red-600" />
              <span>{error}</span>
            </div>
          )}
          {successMsg && (
            <div className="mb-4 flex items-start gap-2 rounded-xl border border-emerald-200 bg-emerald-50 px-3.5 py-2.5 text-sm text-emerald-800">
              <CheckCircle2 className="mt-0.5 h-4 w-4 shrink-0 text-emerald-600" />
              <span>{successMsg}</span>
            </div>
          )}

          {/* LOGIN FORM */}
          {mode === 'login' && (
            <form onSubmit={handleLogin} className="space-y-4">
              <div>
                <label
                  htmlFor="auth-login-user"
                  className="mb-1.5 block text-xs font-bold text-slate-700"
                >
                  Tên đăng nhập
                </label>
                <input
                  id="auth-login-user"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="Nhập tên đăng nhập..."
                  className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white sm:text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-login-pw"
                  className="mb-1.5 block text-xs font-bold text-slate-700"
                >
                  Mật khẩu
                </label>
                <div className="relative">
                  <input
                    id="auth-login-pw"
                    type={showPw ? 'text' : 'password'}
                    autoComplete="current-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Nhập mật khẩu..."
                    className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-11 pl-3.5 text-base text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white sm:text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    className="absolute top-1/2 right-2 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                    aria-label={showPw ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    {showPw ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                  </button>
                </div>
              </div>

              <button
                type="submit"
                className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0f2942] px-4 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-[#1a4d80]"
              >
                <LogIn className="h-4.5 w-4.5" />
                Đăng nhập
              </button>

              <div className="flex items-center justify-between pt-1 text-xs">
                <button
                  type="button"
                  onClick={() => switchMode('forgot')}
                  className="cursor-pointer font-semibold text-blue-700 hover:underline"
                >
                  Quên mật khẩu?
                </button>
                <button
                  type="button"
                  onClick={() => switchMode('register')}
                  className="cursor-pointer font-semibold text-slate-600 hover:text-slate-900 hover:underline"
                >
                  Chưa có tài khoản? Đăng ký
                </button>
              </div>
            </form>
          )}

          {/* REGISTER FORM */}
          {mode === 'register' && (
            <form onSubmit={handleRegister} className="space-y-4">
              <div className="rounded-xl border border-blue-100 bg-blue-50/80 px-3.5 py-2.5 text-xs leading-relaxed text-blue-900">
                Mật khẩu tự do — <strong>không yêu cầu độ dài/ký tự đặc biệt</strong> và{' '}
                <strong>được phép trùng tên đăng nhập</strong>.
              </div>

              <div>
                <label
                  htmlFor="auth-reg-user"
                  className="mb-1.5 block text-xs font-bold text-slate-700"
                >
                  Tên đăng nhập
                </label>
                <input
                  id="auth-reg-user"
                  type="text"
                  autoComplete="username"
                  value={username}
                  onChange={(e) => setUsername(e.target.value)}
                  placeholder="VD: quyen, hocvien1..."
                  className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white sm:text-sm"
                />
              </div>

              <div>
                <label
                  htmlFor="auth-reg-pw"
                  className="mb-1.5 block text-xs font-bold text-slate-700"
                >
                  Mật khẩu (tự do, cho phép trùng tên đăng nhập)
                </label>
                <div className="relative">
                  <input
                    id="auth-reg-pw"
                    type={showPw ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Nhập mật khẩu bất kỳ..."
                    className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-11 pl-3.5 text-base text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white sm:text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    className="absolute top-1/2 right-2 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                    aria-label={showPw ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    {showPw ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="auth-reg-confirm"
                  className="mb-1.5 block text-xs font-bold text-slate-700"
                >
                  Nhập lại mật khẩu
                </label>
                <div className="relative">
                  <input
                    id="auth-reg-confirm"
                    type={showConfirmPw ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={confirmPassword}
                    onChange={(e) => setConfirmPassword(e.target.value)}
                    placeholder="Nhập lại mật khẩu..."
                    className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-11 pl-3.5 text-base text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white sm:text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowConfirmPw((v) => !v)}
                    className="absolute top-1/2 right-2 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                    aria-label={showConfirmPw ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    {showConfirmPw ? (
                      <EyeOff className="h-4.5 w-4.5" />
                    ) : (
                      <Eye className="h-4.5 w-4.5" />
                    )}
                  </button>
                </div>
              </div>

              <div>
                <label
                  htmlFor="auth-reg-hint"
                  className="mb-1.5 block text-xs font-bold text-slate-700"
                >
                  Từ khóa khôi phục{' '}
                  <span className="font-normal text-slate-400">(tùy chọn — dùng khi quên MK)</span>
                </label>
                <input
                  id="auth-reg-hint"
                  type="text"
                  value={recoveryHint}
                  onChange={(e) => setRecoveryHint(e.target.value)}
                  placeholder="VD: tên thú cưng, biệt danh..."
                  className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white sm:text-sm"
                />
              </div>

              {hasGuestProgress && (
                <label className="flex cursor-pointer items-start gap-2.5 rounded-xl border border-emerald-200 bg-emerald-50/70 px-3.5 py-2.5 text-xs text-emerald-950">
                  <input
                    type="checkbox"
                    checked={migrateGuest}
                    onChange={(e) => setMigrateGuest(e.target.checked)}
                    className="mt-0.5 h-4 w-4 rounded accent-emerald-600"
                  />
                  <span>
                    Chuyển toàn bộ lịch sử &amp; tiến độ đang ôn ở chế độ Khách sang tài khoản mới
                    này.
                  </span>
                </label>
              )}

              <button
                type="submit"
                className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-emerald-600 px-4 py-3 text-sm font-extrabold text-white shadow-sm transition hover:bg-emerald-700"
              >
                <UserPlus className="h-4.5 w-4.5" />
                Tạo tài khoản &amp; Bắt đầu học
              </button>
            </form>
          )}

          {/* FORGOT PASSWORD */}
          {mode === 'forgot' && (
            <div className="space-y-4">
              {forgotStep === 1 && (
                <form onSubmit={handleForgotFind} className="space-y-4">
                  <p className="text-xs leading-relaxed text-slate-600">
                    Nhập tên đăng nhập bạn đã tạo trên thiết bị này để đặt lại mật khẩu mới.
                  </p>
                  <div>
                    <label
                      htmlFor="auth-forgot-user"
                      className="mb-1.5 block text-xs font-bold text-slate-700"
                    >
                      Tên đăng nhập
                    </label>
                    <input
                      id="auth-forgot-user"
                      type="text"
                      autoComplete="username"
                      value={username}
                      onChange={(e) => setUsername(e.target.value)}
                      placeholder="Nhập tên đăng nhập cần khôi phục..."
                      className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white sm:text-sm"
                    />
                  </div>
                  <button
                    type="submit"
                    className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0f2942] px-4 py-3 text-sm font-extrabold text-white transition hover:bg-[#1a4d80]"
                  >
                    Tìm tài khoản
                  </button>
                </form>
              )}

              {forgotStep === 2 && forgotFoundUser && (
                <form onSubmit={handleForgotReset} className="space-y-4">
                  <div className="rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-xs text-slate-700">
                    Đang đặt lại mật khẩu cho tài khoản:{' '}
                    <strong className="text-slate-900">{forgotFoundUser.username}</strong>
                  </div>

                  {forgotFoundUser.hasRecoveryHint && !bypassHint ? (
                    <div>
                      <div className="mb-1.5 flex items-center justify-between gap-2">
                        <label
                          htmlFor="auth-forgot-hint"
                          className="text-xs font-bold text-slate-700"
                        >
                          Từ khóa khôi phục
                        </label>
                        <button
                          type="button"
                          onClick={() => {
                            setBypassHint(true);
                            setError(null);
                          }}
                          className="cursor-pointer text-[11px] font-semibold text-blue-700 hover:underline"
                        >
                          Quên cả từ khóa?
                        </button>
                      </div>
                      <input
                        id="auth-forgot-hint"
                        type="text"
                        value={recoveryHint}
                        onChange={(e) => setRecoveryHint(e.target.value)}
                        placeholder="Nhập từ khóa đã đặt khi đăng ký..."
                        className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white sm:text-sm"
                      />
                    </div>
                  ) : (
                    <div className="rounded-xl border border-amber-200 bg-amber-50 px-3.5 py-2.5 text-xs text-amber-900">
                      {forgotFoundUser.hasRecoveryHint
                        ? 'Bạn đã chọn đặt lại mật khẩu trực tiếp trên thiết bị này.'
                        : 'Tài khoản này chưa đặt từ khóa khôi phục — bạn có thể đặt mật khẩu mới ngay.'}
                    </div>
                  )}

                  <div className="rounded-xl border border-blue-100 bg-blue-50/70 px-3.5 py-2 text-xs text-blue-900">
                    Mật khẩu mới tự do — được phép trùng tên đăng nhập và không giới hạn ký tự.
                  </div>

                  <div>
                    <label
                      htmlFor="auth-forgot-newpw"
                      className="mb-1.5 block text-xs font-bold text-slate-700"
                    >
                      Mật khẩu mới
                    </label>
                    <div className="relative">
                      <input
                        id="auth-forgot-newpw"
                        type={showPw ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={password}
                        onChange={(e) => setPassword(e.target.value)}
                        placeholder="Nhập mật khẩu mới..."
                        className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-11 pl-3.5 text-base text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white sm:text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowPw((v) => !v)}
                        className="absolute top-1/2 right-2 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                        aria-label={showPw ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      >
                        {showPw ? (
                          <EyeOff className="h-4.5 w-4.5" />
                        ) : (
                          <Eye className="h-4.5 w-4.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div>
                    <label
                      htmlFor="auth-forgot-confirm"
                      className="mb-1.5 block text-xs font-bold text-slate-700"
                    >
                      Nhập lại mật khẩu mới
                    </label>
                    <div className="relative">
                      <input
                        id="auth-forgot-confirm"
                        type={showConfirmPw ? 'text' : 'password'}
                        autoComplete="new-password"
                        value={confirmPassword}
                        onChange={(e) => setConfirmPassword(e.target.value)}
                        placeholder="Nhập lại mật khẩu mới..."
                        className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-11 pl-3.5 text-base text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white sm:text-sm"
                      />
                      <button
                        type="button"
                        onClick={() => setShowConfirmPw((v) => !v)}
                        className="absolute top-1/2 right-2 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                        aria-label={showConfirmPw ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                      >
                        {showConfirmPw ? (
                          <EyeOff className="h-4.5 w-4.5" />
                        ) : (
                          <Eye className="h-4.5 w-4.5" />
                        )}
                      </button>
                    </div>
                  </div>

                  <div className="flex gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        setForgotStep(1);
                        setError(null);
                      }}
                      className="min-h-[48px] cursor-pointer rounded-xl border border-slate-200 bg-white px-4 py-2.5 text-sm font-bold text-slate-700 hover:bg-slate-50"
                    >
                      Quay lại
                    </button>
                    <button
                      type="submit"
                      className="flex min-h-[48px] flex-1 cursor-pointer items-center justify-center gap-2 rounded-xl bg-amber-500 px-4 py-2.5 text-sm font-extrabold text-slate-950 transition hover:bg-amber-400"
                    >
                      <KeyRound className="h-4 w-4" />
                      Đặt lại mật khẩu
                    </button>
                  </div>
                </form>
              )}

              {forgotStep === 3 && (
                <div className="space-y-3">
                  <button
                    type="button"
                    onClick={() => {
                      const savedUser = forgotFoundUser?.username ?? username;
                      switchMode('login');
                      setUsername(savedUser);
                    }}
                    className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0f2942] px-4 py-3 text-sm font-extrabold text-white transition hover:bg-[#1a4d80]"
                  >
                    <LogIn className="h-4.5 w-4.5" />
                    Đăng nhập ngay
                  </button>
                </div>
              )}
            </div>
          )}

          {/* CHANGE PASSWORD (logged in) */}
          {isChangeMode && (
            <form onSubmit={handleChangePassword} className="space-y-4">
              <div>
                <label
                  htmlFor="auth-chg-cur"
                  className="mb-1.5 block text-xs font-bold text-slate-700"
                >
                  Mật khẩu hiện tại
                </label>
                <input
                  id="auth-chg-cur"
                  type="password"
                  autoComplete="current-password"
                  value={currentPassword}
                  onChange={(e) => setCurrentPassword(e.target.value)}
                  placeholder="Nhập mật khẩu hiện tại..."
                  className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white sm:text-sm"
                />
              </div>
              <div>
                <label
                  htmlFor="auth-chg-new"
                  className="mb-1.5 block text-xs font-bold text-slate-700"
                >
                  Mật khẩu mới (tự do, cho phép trùng tên đăng nhập)
                </label>
                <div className="relative">
                  <input
                    id="auth-chg-new"
                    type={showPw ? 'text' : 'password'}
                    autoComplete="new-password"
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Nhập mật khẩu mới..."
                    className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 py-2.5 pr-11 pl-3.5 text-base text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white sm:text-sm"
                  />
                  <button
                    type="button"
                    onClick={() => setShowPw((v) => !v)}
                    className="absolute top-1/2 right-2 flex h-9 w-9 -translate-y-1/2 cursor-pointer items-center justify-center rounded-lg text-slate-400 hover:bg-slate-200/70 hover:text-slate-700"
                    aria-label={showPw ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                  >
                    {showPw ? <EyeOff className="h-4.5 w-4.5" /> : <Eye className="h-4.5 w-4.5" />}
                  </button>
                </div>
              </div>
              <div>
                <label
                  htmlFor="auth-chg-confirm"
                  className="mb-1.5 block text-xs font-bold text-slate-700"
                >
                  Nhập lại mật khẩu mới
                </label>
                <input
                  id="auth-chg-confirm"
                  type={showConfirmPw ? 'text' : 'password'}
                  autoComplete="new-password"
                  value={confirmPassword}
                  onChange={(e) => setConfirmPassword(e.target.value)}
                  placeholder="Nhập lại mật khẩu mới..."
                  className="min-h-[46px] w-full rounded-xl border border-slate-200 bg-slate-50 px-3.5 py-2.5 text-base text-slate-900 outline-none transition focus:border-blue-500 focus:bg-white sm:text-sm"
                />
              </div>
              <button
                type="submit"
                className="flex min-h-[48px] w-full cursor-pointer items-center justify-center gap-2 rounded-xl bg-[#0f2942] px-4 py-3 text-sm font-extrabold text-white transition hover:bg-[#1a4d80]"
              >
                Lưu mật khẩu mới
              </button>
            </form>
          )}
        </div>
      </div>
    </div>
  );
}
