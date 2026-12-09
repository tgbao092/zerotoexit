import { useEffect, useRef, useState, type FormEvent } from 'react';
import { LogIn, Mail, UserPlus, X } from 'lucide-react';
import {
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
} from '../services/auth';
import { isSupabaseConfigured } from '../services/supabase';

interface AuthModalProps {
  onClose: () => void;
}

export function AuthModal({ onClose }: AuthModalProps) {
  const [mode, setMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const emailInputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    emailInputRef.current?.focus();
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const handleSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!email.trim() || !password) {
      setError('Vui lòng nhập đầy đủ Email và Mật khẩu.');
      return;
    }
    if (mode === 'signup' && password.length < 6) {
      setError('Mật khẩu cần tối thiểu 6 ký tự.');
      return;
    }

    setBusy(true);
    const result =
      mode === 'login'
        ? await signInWithEmail(email, password)
        : await signUpWithEmail(email, password, displayName);
    setBusy(false);

    if (!result.ok) {
      setError(result.message);
      return;
    }

    if (result.needsEmailVerification) {
      setNotice(
        'Đăng ký thành công! Vui lòng kiểm tra hộp thư để xác nhận email trước khi đăng nhập.',
      );
      return;
    }

    onClose();
  };

  const handleGoogleLogin = async () => {
    setError(null);
    setNotice(null);
    setBusy(true);
    const result = await signInWithGoogle();
    setBusy(false);
    if (!result.ok) {
      setError(result.message);
    }
  };

  return (
    <div
      className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-slate-950/85 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="auth-modal-title"
    >
      <div className="my-auto w-full max-w-md rounded-xl border border-slate-700/80 bg-slate-900 p-6">
        <div className="flex items-start justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div className="flex h-9 w-9 shrink-0 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
              {mode === 'login' ? (
                <LogIn className="h-4 w-4" aria-hidden="true" />
              ) : (
                <UserPlus className="h-4 w-4" aria-hidden="true" />
              )}
            </div>
            <div>
              <h2
                id="auth-modal-title"
                className="text-base font-semibold text-zinc-50"
              >
                {mode === 'login'
                  ? 'Đăng nhập tài khoản Founder'
                  : 'Tạo tài khoản mới'}
              </h2>
              <p className="text-xs text-slate-400">
                Lưu lại lịch sử ván chơi cá nhân trên Supabase.
              </p>
            </div>
          </div>

          <button
            type="button"
            onClick={onClose}
            aria-label="Đóng hộp thoại đăng nhập"
            className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-zinc-100"
          >
            <X className="h-4 w-4" aria-hidden="true" />
          </button>
        </div>

        <div className="mt-4 inline-flex w-full rounded-lg border border-slate-800 bg-slate-950 p-0.5">
          <button
            type="button"
            onClick={() => {
              setMode('login');
              setError(null);
              setNotice(null);
            }}
            className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
              mode === 'login'
                ? 'bg-slate-800 text-zinc-100'
                : 'text-slate-400 hover:text-zinc-200'
            }`}
          >
            Đăng nhập
          </button>
          <button
            type="button"
            onClick={() => {
              setMode('signup');
              setError(null);
              setNotice(null);
            }}
            className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
              mode === 'signup'
                ? 'bg-slate-800 text-zinc-100'
                : 'text-slate-400 hover:text-zinc-200'
            }`}
          >
            Đăng ký
          </button>
        </div>

        {!isSupabaseConfigured && (
          <div
            role="status"
            className="mt-4 rounded-lg border border-amber-500/30 bg-amber-500/10 p-3 text-xs text-amber-200"
          >
            Chưa cấu hình biến môi trường Supabase (.env). Bạn vẫn có thể chơi ở
            chế độ Khách (Guest).
          </div>
        )}

        <form onSubmit={handleSubmit} className="mt-4 space-y-3.5">
          {mode === 'signup' && (
            <div>
              <label
                htmlFor="auth-display-name"
                className="block text-xs font-medium text-slate-300"
              >
                Tên hiển thị (tùy chọn)
              </label>
              <input
                id="auth-display-name"
                type="text"
                maxLength={80}
                value={displayName}
                onChange={(e) => setDisplayName(e.target.value)}
                placeholder="Ví dụ: Minh Nguyễn"
                className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-zinc-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
              />
            </div>
          )}

          <div>
            <label
              htmlFor="auth-email"
              className="block text-xs font-medium text-slate-300"
            >
              Email
            </label>
            <input
              ref={emailInputRef}
              id="auth-email"
              type="email"
              autoComplete="email"
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              placeholder="founder@startup.vn"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-zinc-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="auth-password"
              className="block text-xs font-medium text-slate-300"
            >
              Mật khẩu
            </label>
            <input
              id="auth-password"
              type="password"
              autoComplete={
                mode === 'login' ? 'current-password' : 'new-password'
              }
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              placeholder="Tối thiểu 6 ký tự"
              className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-zinc-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          {error && (
            <p role="alert" className="text-xs font-medium text-rose-400">
              {error}
            </p>
          )}

          {notice && (
            <p role="status" className="text-xs font-medium text-emerald-300">
              {notice}
            </p>
          )}

          <button
            type="submit"
            disabled={busy || !isSupabaseConfigured}
            className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
          >
            <Mail className="h-4 w-4" aria-hidden="true" />
            <span>
              {busy
                ? 'Đang xử lý...'
                : mode === 'login'
                  ? 'Đăng nhập bằng Email'
                  : 'Tạo tài khoản'}
            </span>
          </button>
        </form>

        <div className="my-4 flex items-center gap-3 text-[11px] text-slate-500">
          <div className="h-px flex-1 bg-slate-800" />
          <span>hoặc</span>
          <div className="h-px flex-1 bg-slate-800" />
        </div>

        <button
          type="button"
          disabled={busy || !isSupabaseConfigured}
          onClick={() => void handleGoogleLogin()}
          className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-zinc-100 transition-colors hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
        >
          <span>Tiếp tục với Google</span>
        </button>

        <button
          type="button"
          onClick={onClose}
          className="mt-3 w-full py-1.5 text-center text-xs text-slate-400 transition-colors hover:text-zinc-200"
        >
          Tiếp tục chơi ở chế độ Khách (Guest)
        </button>
      </div>
    </div>
  );
}
