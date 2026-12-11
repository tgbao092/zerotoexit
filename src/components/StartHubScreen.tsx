import { useEffect, useState, type FormEvent } from 'react';
import {
  BookOpen,
  Calendar,
  Clock,
  Cloud,
  HardDrive,
  History,
  LogIn,
  LogOut,
  Mail,
  Play,
  Rocket,
  Trash2,
  TrendingUp,
  Trophy,
  User,
  Users,
} from 'lucide-react';
import { INDUSTRIES, MARKET_SENTIMENT_CONFIG } from '../engine/constants';
import {
  formatCountdown,
  getDailyChallengeConfig,
  getMsUntilNextUtcMidnight,
} from '../engine/daily';
import { formatCurrency } from '../engine/simulation';
import {
  signInWithEmail,
  signInWithGoogle,
  signUpWithEmail,
  type AuthUser,
} from '../services/auth';
import type { SavedRunSnapshot } from '../services/saveGame';
import { isSupabaseConfigured } from '../services/supabase';
import type { ThemeMode } from '../services/theme';
import { ThemeToggleButton } from './ThemeToggleButton';

interface StartHubScreenProps {
  authUser: AuthUser | null;
  savedRun: SavedRunSnapshot | null;
  loadingSavedRun: boolean;
  theme: ThemeMode;
  onToggleTheme: () => void;
  onResumeSavedRun: () => void;
  onDiscardSavedRun: () => void;
  onStartNewGame: () => void;
  onStartDailyChallenge: () => void;
  onOpenMultiplayer: () => void;
  onOpenLeaderboard: () => void;
  onOpenHistory: () => void;
  onOpenGuide: () => void;
  onSignOut: () => void;
}

export function StartHubScreen({
  authUser,
  savedRun,
  loadingSavedRun,
  theme,
  onToggleTheme,
  onResumeSavedRun,
  onDiscardSavedRun,
  onStartNewGame,
  onStartDailyChallenge,
  onOpenMultiplayer,
  onOpenLeaderboard,
  onOpenHistory,
  onOpenGuide,
  onSignOut,
}: StartHubScreenProps) {
  const [authMode, setAuthMode] = useState<'login' | 'signup'>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [displayName, setDisplayName] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [countdownMs, setCountdownMs] = useState(() =>
    getMsUntilNextUtcMidnight(),
  );

  useEffect(() => {
    const timer = setInterval(() => {
      setCountdownMs(getMsUntilNextUtcMidnight());
    }, 1000);
    return () => clearInterval(timer);
  }, []);

  const daily = getDailyChallengeConfig();
  const dailyIndustry = INDUSTRIES[daily.industry] ?? INDUSTRIES.saas_ai;
  const dailySentiment = MARKET_SENTIMENT_CONFIG[daily.marketSentiment];

  const handleAuthSubmit = async (e: FormEvent) => {
    e.preventDefault();
    setError(null);
    setNotice(null);

    if (!email.trim() || !password) {
      setError('Vui lòng nhập đầy đủ Email và Mật khẩu.');
      return;
    }
    if (authMode === 'signup' && password.length < 6) {
      setError('Mật khẩu cần tối thiểu 6 ký tự.');
      return;
    }

    setBusy(true);
    const result =
      authMode === 'login'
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
    }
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

  const savedIndustryName = savedRun
    ? INDUSTRIES[savedRun.game.industry]?.name ?? 'SaaS / AI'
    : '';

  return (
    <div className="mx-auto max-w-6xl px-4 py-8 sm:px-6">
      <div className="mb-8 flex flex-col gap-3 border-b border-[var(--border-subtle)] pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-400">
            <TrendingUp className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)]">
                Zero-to-Exit
              </h1>
              <span className="rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[11px] font-medium text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
                FINANCIAL TERMINAL
              </span>
            </div>
            <p className="mt-0.5 text-sm text-[var(--text-secondary)]">
              Mô phỏng chiến thuật khởi nghiệp · Tự động lưu tiến độ đa thiết bị
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <ThemeToggleButton theme={theme} onToggle={onToggleTheme} showLabel />
          <button
            type="button"
            onClick={onOpenGuide}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-200 bg-emerald-50 px-3.5 py-2 text-xs font-semibold text-emerald-700 transition-colors hover:bg-emerald-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/20"
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Luật chơi</span>
          </button>
          <button
            type="button"
            onClick={onOpenLeaderboard}
            className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2 text-xs font-medium text-[var(--text-primary)] shadow-xs transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-500/60 dark:shadow-none"
          >
            <Trophy className="h-3.5 w-3.5 text-amber-500 dark:text-amber-400" aria-hidden="true" />
            <span>Bảng xếp hạng</span>
          </button>
          <button
            type="button"
            onClick={onOpenMultiplayer}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-200 bg-sky-50 px-3.5 py-2 text-xs font-medium text-sky-700 transition-colors hover:bg-sky-100 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-500/60 dark:border-sky-500/40 dark:bg-sky-500/10 dark:text-sky-300 dark:hover:bg-sky-500/20"
          >
            <Users className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Phòng nhiều người (Realtime)</span>
          </button>
        </div>
      </div>

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
        {/* Khối 1: Tài khoản (Auth / Profile) */}
        <section
          aria-label="Tài khoản Founder"
          className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs dark:shadow-none lg:col-span-5"
        >
          {authUser ? (
            <div className="flex h-full flex-col justify-between">
              <div>
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400">
                    <User className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] font-medium uppercase tracking-wider text-emerald-600 dark:text-emerald-400">
                      Đã đồng bộ Cloud Save
                    </div>
                    <h2 className="truncate text-base font-semibold text-[var(--text-primary)]">
                      {authUser.displayName}
                    </h2>
                    {authUser.email && (
                      <p className="truncate text-xs text-[var(--text-secondary)]">
                        {authUser.email}
                      </p>
                    )}
                  </div>
                </div>

                <p className="mt-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 text-xs leading-relaxed text-[var(--text-secondary)]">
                  Mọi ván chơi của bạn được tự động sao lưu lên Supabase Cloud
                  sau mỗi quý để tiếp tục trên bất kỳ thiết bị nào.
                </p>
              </div>

              <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={onOpenHistory}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)]"
                >
                  <History className="h-3.5 w-3.5 text-sky-600 dark:text-sky-400" aria-hidden="true" />
                  <span>Lịch sử ván chơi</span>
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-3.5 py-2.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Đăng xuất</span>
                </button>
              </div>
            </div>
          ) : (
            <div>
              <div className="flex items-center gap-2.5">
                <LogIn className="h-4 w-4 text-emerald-600 dark:text-emerald-400" aria-hidden="true" />
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Đăng nhập / Đăng ký tài khoản
                </h2>
              </div>
              <p className="mt-1 text-xs text-[var(--text-secondary)]">
                Đăng nhập để bật Cloud Save đa thiết bị và lưu lịch sử cá nhân.
              </p>

              <div className="mt-4 inline-flex w-full rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setError(null);
                    setNotice(null);
                  }}
                  className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                    authMode === 'login'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs dark:shadow-none'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Đăng nhập
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('signup');
                    setError(null);
                    setNotice(null);
                  }}
                  className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                    authMode === 'signup'
                      ? 'bg-[var(--bg-surface)] text-[var(--text-primary)] shadow-xs dark:shadow-none'
                      : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                  }`}
                >
                  Đăng ký
                </button>
              </div>

              {!isSupabaseConfigured && (
                <div
                  role="status"
                  className="mt-3 rounded-lg border border-amber-200 bg-amber-50 p-2.5 text-[11px] text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-200"
                >
                  Chưa cấu hình Supabase (.env). Bản lưu tạm vẫn hoạt động trên
                  trình duyệt hiện tại.
                </div>
              )}

              <form onSubmit={handleAuthSubmit} className="mt-3.5 space-y-3">
                {authMode === 'signup' && (
                  <div>
                    <label
                      htmlFor="hub-auth-name"
                      className="block text-xs font-medium text-[var(--text-secondary)]"
                    >
                      Tên hiển thị (tùy chọn)
                    </label>
                    <input
                      id="hub-auth-name"
                      type="text"
                      maxLength={80}
                      value={displayName}
                      onChange={(e) => setDisplayName(e.target.value)}
                      placeholder="Ví dụ: Minh Nguyễn"
                      className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-input)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="hub-auth-email"
                    className="block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Email
                  </label>
                  <input
                    id="hub-auth-email"
                    type="email"
                    autoComplete="email"
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    placeholder="founder@startup.vn"
                    className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-input)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                <div>
                  <label
                    htmlFor="hub-auth-password"
                    className="block text-xs font-medium text-[var(--text-secondary)]"
                  >
                    Mật khẩu
                  </label>
                  <input
                    id="hub-auth-password"
                    type="password"
                    autoComplete={
                      authMode === 'login' ? 'current-password' : 'new-password'
                    }
                    value={password}
                    onChange={(e) => setPassword(e.target.value)}
                    placeholder="Tối thiểu 6 ký tự"
                    className="mt-1 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-input)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
                  />
                </div>

                {error && (
                  <p role="alert" className="text-xs font-medium text-rose-600 dark:text-rose-400">
                    {error}
                  </p>
                )}

                {notice && (
                  <p role="status" className="text-xs font-medium text-emerald-700 dark:text-emerald-300">
                    {notice}
                  </p>
                )}

                <button
                  type="submit"
                  disabled={busy || !isSupabaseConfigured}
                  className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2 text-xs font-semibold text-white transition-colors hover:bg-emerald-500 disabled:cursor-not-allowed disabled:bg-[var(--bg-elevated)] disabled:text-[var(--text-muted)] dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
                >
                  <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>
                    {busy
                      ? 'Đang xử lý...'
                      : authMode === 'login'
                        ? 'Đăng nhập bằng Email'
                        : 'Tạo tài khoản'}
                  </span>
                </button>
              </form>

              <button
                type="button"
                disabled={busy || !isSupabaseConfigured}
                onClick={() => void handleGoogleLogin()}
                className="mt-2.5 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-[var(--border-strong)] bg-[var(--bg-surface)] px-4 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:bg-[var(--bg-elevated)] disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span>Tiếp tục với Google</span>
              </button>

              <p className="mt-3 text-center text-[11px] text-[var(--text-secondary)]">
                Hoặc{' '}
                <button
                  type="button"
                  onClick={onStartNewGame}
                  className="font-medium text-emerald-600 underline hover:text-emerald-500 dark:text-emerald-400 dark:hover:text-emerald-300"
                >
                  chơi nhanh không cần tài khoản
                </button>
              </p>
            </div>
          )}
        </section>

        {/* Khối 2 & 3: Tiếp tục ván đang chơi + Bắt đầu mới */}
        <div className="space-y-5 lg:col-span-7">
          {loadingSavedRun ? (
            <div
              role="status"
              aria-busy="true"
              className="h-44 animate-pulse rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]"
            />
          ) : (
            savedRun && (
              <section
                aria-label="Tiếp tục ván đang chơi"
                className="rounded-xl border border-emerald-300 bg-[var(--bg-surface)] p-5 shadow-sm shadow-emerald-500/10 dark:border-emerald-500/45 dark:shadow-[0_0_28px_rgba(16,185,129,0.12)]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 rounded border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-semibold text-emerald-700 dark:border-emerald-500/35 dark:bg-emerald-500/15 dark:text-emerald-300">
                    {savedRun.source === 'cloud' ? (
                      <Cloud className="h-3.5 w-3.5" aria-hidden="true" />
                    ) : (
                      <HardDrive className="h-3.5 w-3.5" aria-hidden="true" />
                    )}
                    <span>
                      {savedRun.source === 'cloud'
                        ? 'Bản lưu Cloud (Supabase)'
                        : 'Bản lưu trên máy (Local)'}
                    </span>
                  </div>
                  <span className="font-mono tabular-nums text-[11px] text-[var(--text-secondary)]">
                    Lưu lúc:{' '}
                    {new Date(savedRun.updatedAt).toLocaleString('vi-VN')}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-[var(--text-primary)]">
                      {savedRun.profile.companyName}
                    </h2>
                    <p className="text-xs text-[var(--text-secondary)]">
                      {savedIndustryName} ·{' '}
                      {savedRun.game.gameMode === 'endless'
                        ? 'Chế độ Vô tận'
                        : 'Chế độ Chuẩn (16 Quý)'}
                    </p>
                  </div>
                  <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1 font-mono tabular-nums text-xs font-semibold text-[var(--text-primary)]">
                    Đang ở Quý {savedRun.game.quarter}
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-3 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3 font-mono tabular-nums text-xs">
                  <div>
                    <div className="text-[10px] uppercase text-[var(--text-muted)]">
                      Tiền mặt
                    </div>
                    <div className="mt-0.5 text-sm font-semibold text-emerald-600 dark:text-emerald-400">
                      {formatCurrency(savedRun.game.cash)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-[var(--text-muted)]">
                      Doanh thu / quý
                    </div>
                    <div className="mt-0.5 text-sm font-semibold text-sky-600 dark:text-sky-400">
                      {formatCurrency(savedRun.game.revenue)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-[var(--text-muted)]">
                      Định giá
                    </div>
                    <div className="mt-0.5 text-sm font-semibold text-cyan-700 dark:text-cyan-300">
                      {formatCurrency(savedRun.game.valuation)}
                    </div>
                  </div>
                </div>

                {!savedRun.game.seedToken && !savedRun.game.challengeDate && (
                  <p className="mt-3 rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-[11px] leading-relaxed text-amber-800 dark:border-amber-500/35 dark:bg-amber-500/10 dark:text-amber-300">
                    Bản lưu cũ / khởi tạo offline chưa có chữ ký seed từ server — tiếp tục chơi sẽ chỉ lưu cục bộ (không ghi BXH toàn cục).
                  </p>
                )}

                <div className="mt-4 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={onResumeSavedRun}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
                  >
                    <Play className="h-4 w-4" aria-hidden="true" />
                    <span className="tabular-nums">Tiếp tục chơi (Quý {savedRun.game.quarter})</span>
                  </button>
                  <button
                    type="button"
                    onClick={onDiscardSavedRun}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-xs font-medium text-rose-600 transition-colors hover:border-rose-300 hover:bg-rose-50 dark:text-rose-300 dark:hover:border-rose-500/40 dark:hover:bg-rose-500/10"
                  >
                    <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Hủy bản lưu</span>
                  </button>
                </div>
              </section>
            )
          )}

          <section
            aria-label="Khởi tạo ván chơi mới"
            className="rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xs dark:shadow-none"
          >
            <h2 className="text-base font-semibold text-[var(--text-primary)]">
              Bắt đầu hành trình mới
            </h2>
            <p className="mt-1 text-xs text-[var(--text-secondary)]">
              Chọn 1 trong 4 ngành công nghiệp, đối đầu đối thủ AI và chinh phục
              đỉnh cao IPO hoặc đấu trường Multiplayer Realtime.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={onStartNewGame}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-3 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
              >
                <Rocket className="h-4 w-4" aria-hidden="true" />
                <span>Khởi tạo Startup mới</span>
              </button>

              <button
                type="button"
                onClick={onOpenMultiplayer}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-sky-200 bg-sky-50 px-4 py-3 text-sm font-semibold text-sky-700 transition-colors hover:bg-sky-100 dark:border-sky-500/40 dark:bg-sky-500/10 dark:text-sky-300 dark:hover:bg-sky-500/20"
              >
                <Users className="h-4 w-4" aria-hidden="true" />
                <span>Phòng nhiều người (Realtime)</span>
              </button>
            </div>
          </section>

          <section
            aria-label="Thử thách Hôm nay (Daily Challenge)"
            className="rounded-xl border border-amber-200 bg-gradient-to-br from-amber-50/90 via-[var(--bg-surface)] to-[var(--bg-surface)] p-5 shadow-xs dark:border-amber-500/45 dark:from-amber-500/10 dark:via-slate-900/90 dark:to-slate-900 dark:shadow-none"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 rounded border border-amber-200 bg-amber-100/80 px-2.5 py-1 text-[11px] font-semibold text-amber-800 dark:border-amber-500/40 dark:bg-amber-500/15 dark:text-amber-300">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                <span className="tabular-nums">Thử thách Hôm nay · {daily.challengeDate} (UTC)</span>
              </div>
              <span className="inline-flex items-center gap-1 font-mono tabular-nums text-xs text-[var(--text-secondary)]">
                <Clock className="h-3.5 w-3.5 text-amber-600 dark:text-amber-400" aria-hidden="true" />
                <span>Làm mới sau: {formatCountdown(countdownMs)}</span>
              </span>
            </div>

            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-[var(--text-primary)]">
                  Daily Challenge — Đua bảng xếp hạng ngày
                </h2>
                <p className="mt-1 text-xs text-[var(--text-secondary)]">
                  Ngành hôm nay:{' '}
                  <strong className="text-emerald-700 dark:text-emerald-300">{dailyIndustry.name}</strong>{' '}
                  · Tâm lý:{' '}
                  <strong className="text-cyan-700 dark:text-cyan-300">{dailySentiment.shortLabel}</strong>
                  . Mọi người chơi cùng 1 seed công bằng.
                </p>
              </div>
              <button
                type="button"
                onClick={onStartDailyChallenge}
                className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg border border-amber-500 bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400"
              >
                <Trophy className="h-4 w-4" aria-hidden="true" />
                <span>Chơi Daily Challenge</span>
              </button>
            </div>
          </section>
        </div>
      </div>
    </div>
  );
}
