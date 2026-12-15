import { useEffect, useState, type FormEvent } from 'react';
import {
  ArrowRight,
  BookOpen,
  Calendar,
  Clock,
  Cloud,
  HardDrive,
  History,
  LogOut,
  Mail,
  Play,
  Rocket,
  Trash2,
  TrendingUp,
  Trophy,
  User,
  Users,
  Zap,
} from 'lucide-react';
import {
  INDUSTRIES,
  IPO_THRESHOLDS,
  MARKET_SENTIMENT_CONFIG,
} from '../engine/constants';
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
    <div className="z2e-entry-grid-bg relative flex flex-1 flex-col lg:min-h-0 lg:overflow-hidden">
      <svg
        className="pointer-events-none absolute inset-0 z-0 h-full w-full opacity-45"
        viewBox="0 0 1440 900"
        preserveAspectRatio="none"
        aria-hidden="true"
      >
        <defs>
          <linearGradient id="entryBgArea" x1="0" y1="0" x2="0" y2="1">
            <stop offset="0%" stopColor="var(--accent-cyan)" stopOpacity="0.16" />
            <stop offset="100%" stopColor="var(--accent-cyan)" stopOpacity="0" />
          </linearGradient>
        </defs>
        <polygon
          fill="url(#entryBgArea)"
          points="0,780 260,740 520,680 780,590 1040,430 1300,220 1440,140 1440,900 0,900"
        />
        <polyline
          fill="none"
          stroke="var(--accent-cyan)"
          strokeOpacity="0.32"
          strokeWidth="2"
          points="0,780 260,740 520,680 780,590 1040,430 1300,220 1440,140"
        />
        <polyline
          fill="none"
          stroke="var(--accent-primary)"
          strokeOpacity="0.22"
          strokeWidth="1.5"
          strokeDasharray="6 6"
          points="0,810 340,775 680,710 1020,610 1440,420"
        />
      </svg>

      {/* Top Compact Status Bar */}
      <header className="surface-glass relative z-10 shrink-0 border-b border-[var(--border-subtle)] px-4 py-2.5 backdrop-blur-md sm:px-6">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3">
          <div className="flex items-center gap-2.5">
            <div
              className="grid h-8 w-8 shrink-0 place-items-center rounded-md border border-[var(--accent-primary)]/45 bg-[color-mix(in_srgb,var(--accent-primary)_16%,transparent)] text-[var(--accent-cyan)]"
              aria-hidden="true"
            >
              <TrendingUp className="h-4 w-4" />
            </div>
            <div>
              <div className="text-sm font-bold uppercase tracking-wider text-[var(--text-primary)]">
                Zero to Exit
              </div>
              <div className="font-mono text-[10px] tracking-wider text-[var(--text-muted)]">
                MÔ PHỎNG CHIẾN LƯỢC STARTUP
              </div>
            </div>
          </div>

          <div className="flex flex-wrap items-center gap-2">
            <span className="tone-positive hidden items-center gap-1.5 rounded-md border px-2.5 py-1 font-mono text-[10px] font-semibold tracking-wider sm:inline-flex">
              <span
                className="h-1.5 w-1.5 rounded-full bg-current shadow-[0_0_8px_currentColor]"
                aria-hidden="true"
              />
              <span>MÔ PHỎNG: SẴN SÀNG</span>
            </span>

            <ThemeToggleButton theme={theme} onToggle={onToggleTheme} showLabel />

            <button
              type="button"
              onClick={onOpenGuide}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-hud)] hover:bg-[var(--bg-interactive)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
            >
              <BookOpen className="h-3.5 w-3.5 text-[var(--accent-cyan)]" aria-hidden="true" />
              <span>Luật chơi</span>
            </button>

            <button
              type="button"
              onClick={onOpenLeaderboard}
              className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-hud)] hover:bg-[var(--bg-interactive)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
            >
              <Trophy className="h-3.5 w-3.5 text-[var(--status-warning)]" aria-hidden="true" />
              <span>Bảng xếp hạng</span>
            </button>

            <button
              type="button"
              onClick={onOpenMultiplayer}
              className="tone-info inline-flex cursor-pointer items-center gap-1.5 rounded-md border px-2.5 py-1.5 text-xs font-semibold transition-colors hover:brightness-110 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--status-info)]"
            >
              <Users className="h-3.5 w-3.5" aria-hidden="true" />
              <span>Phòng nhiều người</span>
            </button>
          </div>
        </div>
      </header>

      {/* Center Two-Column Entry Stage */}
      <main className="relative z-10 flex flex-1 items-center justify-center overflow-y-auto px-4 py-4 sm:px-6 lg:min-h-0 lg:overflow-hidden lg:py-5">
        <div className="mx-auto grid w-full max-w-6xl grid-cols-1 items-stretch gap-5 lg:grid-cols-12">
          {/* Left Panel: Hồ sơ khởi đầu */}
          <section
            aria-label="Hồ sơ khởi đầu"
            className="flex flex-col justify-between gap-4 rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)]/92 p-5 shadow-lg backdrop-blur-xs dark:shadow-[0_20px_44px_rgba(0,0,0,0.45)] sm:p-6 lg:col-span-7"
          >
            <div>
              <span className="tone-valuation mb-3 inline-flex items-center gap-1.5 rounded border px-2.5 py-1 font-mono text-[10px] font-bold uppercase tracking-wider">
                Hồ sơ khởi đầu · Chu kỳ 16 Quý
              </span>

              <h1 className="text-2xl font-bold tracking-tight text-[var(--text-primary)] sm:text-[28px] sm:leading-tight">
                Từ Ý tưởng đến Thương vụ Thoái vốn IPO
              </h1>

              <p className="mt-2 max-w-[56ch] text-xs leading-relaxed text-[var(--text-secondary)] sm:text-[13px]">
                Điều hành startup công nghệ qua 16 quý biến động: cân bằng dòng tiền, kiểm soát nợ kỹ thuật, gọi vốn qua các vòng và xử lý xung đột C-Suite để chạm ngưỡng IPO hoặc M&amp;A.
              </p>

              {/* 3 Economic Stakes Cards */}
              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Ngành Daily hôm nay
                  </div>
                  <div className="mt-1 truncate font-mono text-sm font-bold text-[var(--status-positive)]">
                    {dailyIndustry.name}
                  </div>
                  <div className="mt-0.5 truncate text-[11px] text-[var(--text-secondary)]">
                    Tâm lý: {dailySentiment.shortLabel}
                  </div>
                </div>

                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
                  <div className="text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    Mục tiêu Thoái vốn
                  </div>
                  <div className="mt-1 font-mono tabular-nums text-sm font-bold text-[var(--accent-cyan)]">
                    {formatCurrency(IPO_THRESHOLDS.minValuation)}+ IPO
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    Hoặc M&amp;A chiến lược
                  </div>
                </div>

                <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
                  <div className="flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-[var(--text-muted)]">
                    <Clock className="h-3 w-3 text-[var(--status-warning)]" aria-hidden="true" />
                    <span>Làm mới Daily sau</span>
                  </div>
                  <div className="mt-1 font-mono tabular-nums text-sm font-bold text-[var(--status-warning)]">
                    {formatCountdown(countdownMs)}
                  </div>
                  <div className="mt-0.5 font-mono text-[11px] text-[var(--text-secondary)]">
                    Seed {daily.challengeDate}
                  </div>
                </div>
              </div>

              {/* Primary Launch Actions */}
              <div className="mt-4 grid grid-cols-1 gap-2.5 sm:grid-cols-3">
                <button
                  type="button"
                  onClick={onStartNewGame}
                  className="z2e-primary-btn inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-md px-3.5 py-2 text-xs font-bold focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
                >
                  <Rocket className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Khởi tạo Startup mới</span>
                </button>

                <button
                  type="button"
                  onClick={onStartDailyChallenge}
                  className="tone-warning-interactive inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-md border px-3.5 py-2 text-xs font-bold transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--status-warning)]"
                >
                  <Calendar className="h-3.5 w-3.5" aria-hidden="true" />
                  <span>Daily Challenge</span>
                </button>

                <button
                  type="button"
                  onClick={onOpenMultiplayer}
                  className="inline-flex min-h-10 cursor-pointer items-center justify-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-cyan)] hover:bg-[var(--bg-interactive)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-cyan)]"
                >
                  <Users className="h-3.5 w-3.5 text-[var(--accent-cyan)]" aria-hidden="true" />
                  <span>Đấu trường Realtime</span>
                </button>
              </div>
            </div>

            {/* Saved Run Resume Banner OR Mini Trajectory Preview */}
            {loadingSavedRun ? (
              <div
                role="status"
                aria-busy="true"
                className="h-24 animate-pulse rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)]"
              />
            ) : savedRun ? (
              <div
                aria-label="Tiếp tục ván đang chơi"
                className="rounded-lg border border-[var(--accent-primary)]/45 bg-[color-mix(in_srgb,var(--accent-primary)_8%,var(--bg-subtle))] p-3.5"
              >
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <div className="flex flex-wrap items-center gap-2">
                    <span className="inline-flex items-center gap-1 rounded border border-[var(--accent-primary)]/40 bg-[color-mix(in_srgb,var(--accent-primary)_14%,transparent)] px-2 py-0.5 text-[10px] font-semibold text-[var(--accent-primary-hover)]">
                      {savedRun.source === 'cloud' ? (
                        <Cloud className="h-3 w-3" aria-hidden="true" />
                      ) : (
                        <HardDrive className="h-3 w-3" aria-hidden="true" />
                      )}
                      <span>
                        {savedRun.source === 'cloud'
                          ? 'Cloud Save'
                          : 'Lưu trên máy'}
                      </span>
                    </span>
                    <span className="text-xs font-bold text-[var(--text-primary)]">
                      {savedRun.profile.companyName}
                    </span>
                    <span className="font-mono tabular-nums text-[11px] text-[var(--text-secondary)]">
                      · {savedIndustryName} · Quý {savedRun.game.quarter}
                    </span>
                  </div>
                  <span className="font-mono tabular-nums text-[10px] text-[var(--text-muted)]">
                    {new Date(savedRun.updatedAt).toLocaleString('vi-VN')}
                  </span>
                </div>

                <div className="mt-2.5 flex flex-wrap items-center justify-between gap-3">
                  <div className="flex flex-wrap items-center gap-3 font-mono tabular-nums text-[11px]">
                    <span className="text-[var(--status-positive)]">
                      Tiền: {formatCurrency(savedRun.game.cash)}
                    </span>
                    <span className="text-[var(--status-info)]">
                      DT/Q: {formatCurrency(savedRun.game.revenue)}
                    </span>
                    <span className="text-[var(--accent-cyan)]">
                      Định giá: {formatCurrency(savedRun.game.valuation)}
                    </span>
                  </div>

                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={onResumeSavedRun}
                      className="inline-flex cursor-pointer items-center gap-1.5 rounded-md border border-[var(--accent-primary)]/55 bg-[color-mix(in_srgb,var(--accent-primary)_18%,transparent)] px-3 py-1.5 text-xs font-bold text-[var(--accent-primary-hover)] transition-colors hover:bg-[color-mix(in_srgb,var(--accent-primary)_28%,transparent)]"
                    >
                      <Play className="h-3.5 w-3.5" aria-hidden="true" />
                      <span className="tabular-nums">
                        Tiếp tục (Quý {savedRun.game.quarter})
                      </span>
                    </button>
                    <button
                      type="button"
                      onClick={onDiscardSavedRun}
                      aria-label="Hủy bản lưu"
                      title="Hủy bản lưu"
                      className="inline-flex cursor-pointer items-center gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-medium text-[var(--status-danger)] transition-colors hover:border-[var(--status-danger)]/40 hover:bg-[color-mix(in_srgb,var(--status-danger)_10%,transparent)]"
                    >
                      <Trash2 className="h-3.5 w-3.5" aria-hidden="true" />
                      <span>Hủy</span>
                    </button>
                  </div>
                </div>

                {!savedRun.game.seedToken && !savedRun.game.challengeDate && (
                  <p className="mt-2 text-[11px] leading-snug text-[var(--status-warning)]">
                    Bản lưu offline chưa có chữ ký seed từ server — tiếp tục chơi sẽ chỉ lưu cục bộ.
                  </p>
                )}
              </div>
            ) : (
              <div className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3">
                <div className="mb-1.5 flex items-center justify-between text-[11px]">
                  <span className="font-semibold text-[var(--text-primary)]">
                    Lộ trình Định giá Kỳ vọng (Pre-Seed → IPO)
                  </span>
                  <span className="font-mono text-[10px] text-[var(--text-muted)]">
                    MỤC TIÊU: 16 QUÝ
                  </span>
                </div>
                <svg
                  viewBox="0 0 480 68"
                  className="h-16 w-full"
                  preserveAspectRatio="none"
                  role="img"
                  aria-label="Đường cong tăng trưởng định giá mục tiêu"
                >
                  <line
                    x1="12"
                    y1="54"
                    x2="468"
                    y2="54"
                    stroke="var(--border-subtle)"
                    strokeWidth="1"
                  />
                  <polyline
                    fill="none"
                    stroke="var(--accent-cyan)"
                    strokeWidth="2.2"
                    strokeLinecap="round"
                    points="16,50 110,44 210,35 320,22 464,8"
                  />
                  <circle cx="16" cy="50" r="3" fill="var(--accent-primary)" />
                  <circle cx="150" cy="41" r="3" fill="var(--accent-cyan)" />
                  <circle cx="310" cy="23" r="3" fill="var(--accent-cyan)" />
                  <circle cx="464" cy="8" r="4" fill="var(--status-positive)" />
                  <text
                    x="12"
                    y="65"
                    fill="var(--text-muted)"
                    fontSize="9"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    PRE-SEED ($1.5M)
                  </text>
                  <text
                    x="132"
                    y="65"
                    fill="var(--text-muted)"
                    fontSize="9"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    SERIES A
                  </text>
                  <text
                    x="292"
                    y="65"
                    fill="var(--text-muted)"
                    fontSize="9"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    SERIES B
                  </text>
                  <text
                    x="412"
                    y="65"
                    fill="var(--status-positive)"
                    fontSize="9"
                    fontWeight="700"
                    fontFamily="JetBrains Mono, monospace"
                  >
                    IPO $12M+
                  </text>
                </svg>
              </div>
            )}
          </section>

          {/* Right Panel: Auth / Founder Card */}
          <section
            aria-label="Tài khoản Founder"
            className="flex flex-col justify-between rounded-xl border border-[var(--border-strong)] bg-[var(--bg-surface)]/95 p-5 shadow-xl backdrop-blur-xs dark:shadow-[0_24px_48px_rgba(0,0,0,0.55)] sm:p-6 lg:col-span-5"
          >
            {authUser ? (
              <div className="flex h-full flex-col justify-between">
                <div>
                  <div className="flex items-center gap-3">
                    <div className="flex h-11 w-11 shrink-0 items-center justify-center rounded-lg border border-[var(--accent-primary)]/40 bg-[color-mix(in_srgb,var(--accent-primary)_14%,transparent)] text-[var(--accent-cyan)]">
                      <User className="h-5 w-5" aria-hidden="true" />
                    </div>
                    <div className="min-w-0">
                      <div className="font-mono text-[10px] font-semibold uppercase tracking-wider text-[var(--status-positive)]">
                        Đã đồng bộ Cloud Save
                      </div>
                      <h2 className="truncate text-base font-bold text-[var(--text-primary)]">
                        {authUser.displayName}
                      </h2>
                      {authUser.email && (
                        <p className="truncate text-xs text-[var(--text-secondary)]">
                          {authUser.email}
                        </p>
                      )}
                    </div>
                  </div>

                  <p className="mt-4 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5 text-xs leading-relaxed text-[var(--text-secondary)]">
                    Mọi ván chơi của bạn được tự động sao lưu lên Supabase Cloud sau mỗi quý để tiếp tục trên bất kỳ thiết bị nào.
                  </p>
                </div>

                <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
                  <button
                    type="button"
                    onClick={onOpenHistory}
                    className="inline-flex flex-1 cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2.5 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)] hover:bg-[var(--bg-interactive)]"
                  >
                    <History className="h-3.5 w-3.5 text-[var(--accent-cyan)]" aria-hidden="true" />
                    <span>Lịch sử ván chơi</span>
                  </button>
                  <button
                    type="button"
                    onClick={onSignOut}
                    className="inline-flex cursor-pointer items-center justify-center gap-1.5 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                  >
                    <LogOut className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>Đăng xuất</span>
                  </button>
                </div>
              </div>
            ) : (
              <div>
                <div
                  className="mb-4 grid grid-cols-2 gap-1 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-1"
                  role="tablist"
                >
                  <button
                    type="button"
                    role="tab"
                    aria-selected={authMode === 'login'}
                    onClick={() => {
                      setAuthMode('login');
                      setError(null);
                      setNotice(null);
                    }}
                    className={`cursor-pointer rounded px-3 py-1.5 text-xs font-semibold transition-colors ${
                      authMode === 'login'
                        ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    Đăng nhập
                  </button>
                  <button
                    type="button"
                    role="tab"
                    aria-selected={authMode === 'signup'}
                    onClick={() => {
                      setAuthMode('signup');
                      setError(null);
                      setNotice(null);
                    }}
                    className={`cursor-pointer rounded px-3 py-1.5 text-xs font-semibold transition-colors ${
                      authMode === 'signup'
                        ? 'bg-[var(--bg-elevated)] text-[var(--text-primary)] shadow-xs'
                        : 'text-[var(--text-secondary)] hover:text-[var(--text-primary)]'
                    }`}
                  >
                    Tạo hồ sơ mới
                  </button>
                </div>

                <h2 className="text-lg font-bold text-[var(--text-primary)]">
                  {authMode === 'login'
                    ? 'Truy cập Bảng điều hành'
                    : 'Khởi tạo Hồ sơ Nhà sáng lập'}
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  {authMode === 'login'
                    ? 'Đăng nhập để đồng bộ tiến trình ván chơi và bảng xếp hạng nhà sáng lập.'
                    : 'Tạo tài khoản mới để lưu lịch sử thoái vốn và tranh hạng toàn cầu.'}
                </p>

                {!isSupabaseConfigured && (
                  <div
                    role="status"
                    className="tone-warning mt-3 rounded-md border p-2.5 text-[11px]"
                  >
                    Chưa cấu hình Supabase (.env). Bản lưu tạm vẫn hoạt động trên trình duyệt hiện tại.
                  </div>
                )}

                <form onSubmit={handleAuthSubmit} className="mt-3.5 space-y-3">
                  {authMode === 'signup' && (
                    <div>
                      <label
                        htmlFor="hub-auth-name"
                        className="flex items-center justify-between text-[11px] font-semibold text-[var(--text-secondary)]"
                      >
                        <span>Tên hiển thị</span>
                        <span className="font-mono text-[10px] text-[var(--text-muted)]">
                          Tùy chọn
                        </span>
                      </label>
                      <input
                        id="hub-auth-name"
                        type="text"
                        maxLength={80}
                        value={displayName}
                        onChange={(e) => setDisplayName(e.target.value)}
                        placeholder="Ví dụ: Minh Nguyễn"
                        className="mt-1 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none focus:shadow-[var(--glow-primary)]"
                      />
                    </div>
                  )}

                  <div>
                    <label
                      htmlFor="hub-auth-email"
                      className="flex items-center justify-between text-[11px] font-semibold text-[var(--text-secondary)]"
                    >
                      <span>Email Nhà sáng lập</span>
                      <span className="font-mono text-[10px] text-[var(--text-muted)]">
                        Bắt buộc
                      </span>
                    </label>
                    <input
                      id="hub-auth-email"
                      type="email"
                      autoComplete="email"
                      value={email}
                      onChange={(e) => setEmail(e.target.value)}
                      placeholder="founder@startup.vn"
                      className="mt-1 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none focus:shadow-[var(--glow-primary)]"
                    />
                  </div>

                  <div>
                    <label
                      htmlFor="hub-auth-password"
                      className="flex items-center justify-between text-[11px] font-semibold text-[var(--text-secondary)]"
                    >
                      <span>Mật khẩu truy cập</span>
                      <span className="font-mono text-[10px] text-[var(--text-muted)]">
                        Tối thiểu 6 ký tự
                      </span>
                    </label>
                    <input
                      id="hub-auth-password"
                      type="password"
                      autoComplete={
                        authMode === 'login' ? 'current-password' : 'new-password'
                      }
                      value={password}
                      onChange={(e) => setPassword(e.target.value)}
                      placeholder="••••••••"
                      className="mt-1 w-full rounded-md border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3 py-2 text-xs text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-[var(--accent-primary)] focus:outline-none focus:shadow-[var(--glow-primary)]"
                    />
                  </div>

                  {error && (
                    <p role="alert" className="text-xs font-medium text-[var(--status-danger)]">
                      {error}
                    </p>
                  )}

                  {notice && (
                    <p role="status" className="text-xs font-medium text-[var(--status-positive)]">
                      {notice}
                    </p>
                  )}

                  <button
                    type="submit"
                    disabled={busy || !isSupabaseConfigured}
                    className="z2e-primary-btn inline-flex min-h-10 w-full cursor-pointer items-center justify-center gap-2 rounded-md px-4 py-2 text-xs font-bold disabled:cursor-not-allowed"
                  >
                    <Mail className="h-3.5 w-3.5" aria-hidden="true" />
                    <span>
                      {busy
                        ? 'Đang xử lý...'
                        : authMode === 'login'
                          ? 'Vào Bảng điều hành'
                          : 'Tạo hồ sơ & Bắt đầu'}
                    </span>
                    <ArrowRight className="h-3.5 w-3.5" aria-hidden="true" />
                  </button>
                </form>

                <div className="my-3 flex items-center gap-2.5 font-mono text-[10px] uppercase tracking-wider text-[var(--text-muted)]">
                  <div className="h-px flex-1 bg-[var(--border-subtle)]" />
                  <span>hoặc bắt đầu ngay</span>
                  <div className="h-px flex-1 bg-[var(--border-subtle)]" />
                </div>

                <div className="space-y-2">
                  <button
                    type="button"
                    disabled={busy || !isSupabaseConfigured}
                    onClick={() => void handleGoogleLogin()}
                    className="inline-flex min-h-9 w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--bg-elevated)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-primary)] hover:bg-[var(--bg-interactive)] disabled:cursor-not-allowed disabled:opacity-50"
                  >
                    <span>Tiếp tục với Google</span>
                  </button>

                  <button
                    type="button"
                    onClick={onStartNewGame}
                    className="inline-flex min-h-9 w-full cursor-pointer items-center justify-center gap-2 rounded-md border border-[var(--border-strong)] bg-[var(--bg-subtle)] px-3.5 py-2 text-xs font-semibold text-[var(--text-primary)] transition-colors hover:border-[var(--accent-cyan)] hover:bg-[var(--bg-interactive)]"
                  >
                    <Zap className="h-3.5 w-3.5 text-[var(--accent-cyan)]" aria-hidden="true" />
                    <span>Chơi nhanh (Chế độ Khách · Lưu cục bộ)</span>
                  </button>
                </div>
              </div>
            )}

            <div className="mt-4 flex items-center justify-between border-t border-[var(--border-subtle)] pt-3 text-[11px] text-[var(--text-muted)]">
              <span>Đồng bộ đám mây &amp; Bảng xếp hạng</span>
              <span className="font-mono tabular-nums">ZERO TO EXIT</span>
            </div>
          </section>
        </div>
      </main>
    </div>
  );
}
