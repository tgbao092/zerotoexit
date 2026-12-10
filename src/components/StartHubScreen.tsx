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

interface StartHubScreenProps {
  authUser: AuthUser | null;
  savedRun: SavedRunSnapshot | null;
  loadingSavedRun: boolean;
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
      <div className="mb-8 flex flex-col gap-3 border-b border-slate-800/80 pb-6 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-3.5">
          <div className="flex h-12 w-12 shrink-0 items-center justify-center rounded-xl border border-emerald-500/35 bg-emerald-500/15 text-emerald-400">
            <TrendingUp className="h-6 w-6" aria-hidden="true" />
          </div>
          <div>
            <div className="flex items-center gap-2.5">
              <h1 className="text-2xl font-bold tracking-tight text-zinc-50">
                Zero-to-Exit
              </h1>
              <span className="rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[11px] font-medium text-emerald-300">
                FINANCIAL TERMINAL
              </span>
            </div>
            <p className="mt-0.5 text-sm text-slate-400">
              Mô phỏng chiến thuật khởi nghiệp · Tự động lưu tiến độ đa thiết bị
            </p>
          </div>
        </div>

        <div className="flex flex-wrap items-center gap-2">
          <button
            type="button"
            onClick={onOpenGuide}
            className="inline-flex items-center gap-1.5 rounded-lg border border-emerald-500/40 bg-emerald-500/10 px-3.5 py-2 text-xs font-semibold text-emerald-300 transition-colors hover:bg-emerald-500/20"
          >
            <BookOpen className="h-3.5 w-3.5" aria-hidden="true" />
            <span>Luật chơi</span>
          </button>
          <button
            type="button"
            onClick={onOpenLeaderboard}
            className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-2 text-xs font-medium text-zinc-200 transition-colors hover:border-slate-600 hover:bg-slate-800"
          >
            <Trophy className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
            <span>Bảng xếp hạng</span>
          </button>
          <button
            type="button"
            onClick={onOpenMultiplayer}
            className="inline-flex items-center gap-1.5 rounded-lg border border-sky-500/40 bg-sky-500/10 px-3.5 py-2 text-xs font-medium text-sky-300 transition-colors hover:bg-sky-500/20"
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
          className="rounded-xl border border-slate-800/90 bg-slate-900/75 p-5 lg:col-span-5"
        >
          {authUser ? (
            <div className="flex h-full flex-col justify-between">
              <div>
                <div className="flex items-center gap-3">
                  <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
                    <User className="h-5 w-5" aria-hidden="true" />
                  </div>
                  <div className="min-w-0">
                    <div className="text-[11px] uppercase tracking-wider text-emerald-400">
                      Đã đồng bộ Cloud Save
                    </div>
                    <h2 className="truncate text-base font-semibold text-zinc-50">
                      {authUser.displayName}
                    </h2>
                    {authUser.email && (
                      <p className="truncate text-xs text-slate-400">
                        {authUser.email}
                      </p>
                    )}
                  </div>
                </div>

                <p className="mt-4 rounded-lg border border-slate-800 bg-slate-950/80 p-3 text-xs leading-relaxed text-slate-300">
                  Mọi ván chơi của bạn được tự động sao lưu lên Supabase Cloud
                  sau mỗi quý để tiếp tục trên bất kỳ thiết bị nào.
                </p>
              </div>

              <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
                <button
                  type="button"
                  onClick={onOpenHistory}
                  className="inline-flex flex-1 items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-xs font-semibold text-zinc-100 transition-colors hover:bg-slate-700"
                >
                  <History className="h-3.5 w-3.5 text-sky-400" aria-hidden="true" />
                  <span>Lịch sử ván chơi</span>
                </button>
                <button
                  type="button"
                  onClick={onSignOut}
                  className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-950 px-3.5 py-2.5 text-xs font-medium text-slate-300 transition-colors hover:bg-slate-800 hover:text-zinc-100"
                >
                  <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Đăng xuất</span>
                </button>
              </div>
            </div>
          ) : (
            <div>
              <div className="flex items-center gap-2.5">
                <LogIn className="h-4 w-4 text-emerald-400" aria-hidden="true" />
                <h2 className="text-base font-semibold text-zinc-50">
                  Đăng nhập / Đăng ký tài khoản
                </h2>
              </div>
              <p className="mt-1 text-xs text-slate-400">
                Đăng nhập để bật Cloud Save đa thiết bị và lưu lịch sử cá nhân.
              </p>

              <div className="mt-4 inline-flex w-full rounded-lg border border-slate-800 bg-slate-950 p-0.5">
                <button
                  type="button"
                  onClick={() => {
                    setAuthMode('login');
                    setError(null);
                    setNotice(null);
                  }}
                  className={`flex-1 rounded-md py-1.5 text-xs font-medium transition-colors ${
                    authMode === 'login'
                      ? 'bg-slate-800 text-zinc-100'
                      : 'text-slate-400 hover:text-zinc-200'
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
                  className="mt-3 rounded-lg border border-amber-500/30 bg-amber-500/10 p-2.5 text-[11px] text-amber-200"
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
                      className="block text-xs font-medium text-slate-300"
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
                      className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-zinc-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
                    />
                  </div>
                )}

                <div>
                  <label
                    htmlFor="hub-auth-email"
                    className="block text-xs font-medium text-slate-300"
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
                    className="mt-1 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-zinc-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
                  />
                </div>

                <div>
                  <label
                    htmlFor="hub-auth-password"
                    className="block text-xs font-medium text-slate-300"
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
                  className="inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2 text-xs font-semibold text-slate-950 transition-colors hover:bg-emerald-400 disabled:cursor-not-allowed disabled:bg-slate-800 disabled:text-slate-500"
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
                className="mt-2.5 inline-flex min-h-10 w-full items-center justify-center gap-2 rounded-lg border border-slate-700 bg-slate-800 px-4 py-2 text-xs font-semibold text-zinc-100 transition-colors hover:bg-slate-700 disabled:cursor-not-allowed disabled:opacity-50"
              >
                <span>Tiếp tục với Google</span>
              </button>

              <p className="mt-3 text-center text-[11px] text-slate-400">
                Hoặc{' '}
                <button
                  type="button"
                  onClick={onStartNewGame}
                  className="font-medium text-emerald-400 underline hover:text-emerald-300"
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
              className="h-44 animate-pulse rounded-xl border border-slate-800 bg-slate-900/75"
            />
          ) : (
            savedRun && (
              <section
                aria-label="Tiếp tục ván đang chơi"
                className="rounded-xl border border-emerald-500/45 bg-slate-900/85 p-5 shadow-[0_0_28px_rgba(16,185,129,0.12)]"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="inline-flex items-center gap-1.5 rounded border border-emerald-500/35 bg-emerald-500/15 px-2.5 py-1 text-[11px] font-semibold text-emerald-300">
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
                  <span className="font-mono text-[11px] text-slate-400">
                    Lưu lúc:{' '}
                    {new Date(savedRun.updatedAt).toLocaleString('vi-VN')}
                  </span>
                </div>

                <div className="mt-3 flex flex-wrap items-baseline justify-between gap-2">
                  <div>
                    <h2 className="text-lg font-bold text-zinc-50">
                      {savedRun.profile.companyName}
                    </h2>
                    <p className="text-xs text-slate-400">
                      {savedIndustryName} ·{' '}
                      {savedRun.game.gameMode === 'endless'
                        ? 'Chế độ Vô tận'
                        : 'Chế độ Chuẩn (16 Quý)'}
                    </p>
                  </div>
                  <span className="rounded border border-slate-700 bg-slate-800 px-2.5 py-1 font-mono text-xs font-semibold text-zinc-100">
                    Đang ở Quý {savedRun.game.quarter}
                  </span>
                </div>

                <div className="mt-4 grid grid-cols-3 gap-3 rounded-lg border border-slate-800 bg-slate-950/90 p-3 font-mono tabular-nums text-xs">
                  <div>
                    <div className="text-[10px] uppercase text-slate-400">
                      Tiền mặt
                    </div>
                    <div className="mt-0.5 text-sm font-semibold text-emerald-400">
                      {formatCurrency(savedRun.game.cash)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-400">
                      Doanh thu / quý
                    </div>
                    <div className="mt-0.5 text-sm font-semibold text-sky-400">
                      {formatCurrency(savedRun.game.revenue)}
                    </div>
                  </div>
                  <div>
                    <div className="text-[10px] uppercase text-slate-400">
                      Định giá
                    </div>
                    <div className="mt-0.5 text-sm font-semibold text-cyan-300">
                      {formatCurrency(savedRun.game.valuation)}
                    </div>
                  </div>
                </div>

                <div className="mt-4 flex flex-wrap gap-2.5">
                  <button
                    type="button"
                    onClick={onResumeSavedRun}
                    className="inline-flex flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
                  >
                    <Play className="h-4 w-4" aria-hidden="true" />
                    <span>Tiếp tục chơi (Quý {savedRun.game.quarter})</span>
                  </button>
                  <button
                    type="button"
                    onClick={onDiscardSavedRun}
                    className="inline-flex items-center justify-center gap-1.5 rounded-lg border border-slate-700 bg-slate-800 px-3.5 py-2.5 text-xs font-medium text-rose-300 transition-colors hover:border-rose-500/40 hover:bg-rose-500/10"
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
            className="rounded-xl border border-slate-800/90 bg-slate-900/75 p-5"
          >
            <h2 className="text-base font-semibold text-zinc-50">
              Bắt đầu hành trình mới
            </h2>
            <p className="mt-1 text-xs text-slate-400">
              Chọn 1 trong 4 ngành công nghiệp, đối đầu đối thủ AI và chinh phục
              đỉnh cao IPO hoặc đấu trường Multiplayer Realtime.
            </p>

            <div className="mt-4 grid grid-cols-1 gap-3 sm:grid-cols-2">
              <button
                type="button"
                onClick={onStartNewGame}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-3 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400"
              >
                <Rocket className="h-4 w-4" aria-hidden="true" />
                <span>Khởi tạo Startup mới</span>
              </button>

              <button
                type="button"
                onClick={onOpenMultiplayer}
                className="inline-flex min-h-12 items-center justify-center gap-2 rounded-lg border border-sky-500/40 bg-sky-500/10 px-4 py-3 text-sm font-semibold text-sky-300 transition-colors hover:bg-sky-500/20"
              >
                <Users className="h-4 w-4" aria-hidden="true" />
                <span>Phòng nhiều người (Realtime)</span>
              </button>
            </div>
          </section>

          <section
            aria-label="Thử thách Hôm nay (Daily Challenge)"
            className="rounded-xl border border-amber-500/45 bg-gradient-to-br from-amber-500/10 via-slate-900/90 to-slate-900 p-5"
          >
            <div className="flex flex-wrap items-center justify-between gap-2">
              <div className="inline-flex items-center gap-1.5 rounded border border-amber-500/40 bg-amber-500/15 px-2.5 py-1 text-[11px] font-semibold text-amber-300">
                <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                <span>Thử thách Hôm nay · {daily.challengeDate} (UTC)</span>
              </div>
              <span className="inline-flex items-center gap-1 font-mono text-xs text-slate-300">
                <Clock className="h-3.5 w-3.5 text-amber-400" aria-hidden="true" />
                <span>Làm mới sau: {formatCountdown(countdownMs)}</span>
              </span>
            </div>

            <div className="mt-3 flex flex-col gap-3 sm:flex-row sm:items-center sm:justify-between">
              <div>
                <h2 className="text-base font-semibold text-zinc-50">
                  Daily Challenge — Đua bảng xếp hạng ngày
                </h2>
                <p className="mt-1 text-xs text-slate-300">
                  Ngành hôm nay:{' '}
                  <strong className="text-emerald-300">{dailyIndustry.name}</strong>{' '}
                  · Tâm lý:{' '}
                  <strong className="text-cyan-300">{dailySentiment.shortLabel}</strong>
                  . Mọi người chơi cùng 1 seed công bằng.
                </p>
              </div>
              <button
                type="button"
                onClick={onStartDailyChallenge}
                className="inline-flex min-h-11 shrink-0 items-center justify-center gap-2 rounded-lg border border-amber-400/70 bg-amber-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-amber-400"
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
