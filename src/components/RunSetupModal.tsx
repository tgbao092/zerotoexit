import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, Loader2, LogIn, LogOut, Rocket, User, Users, X } from 'lucide-react';
import { INDUSTRY_LIST } from '../engine/constants';
import { DIFFICULTY_CONFIG } from '../engine/difficulty';
import { formatCurrency } from '../engine/simulation';
import type { DifficultyLevel, GameMode, IndustryId } from '../engine/types';
import type { AuthUser } from '../services/auth';
import type { RunProfile } from '../services/telemetry';

interface RunSetupModalProps {
  initialProfile: RunProfile | null;
  authUser: AuthUser | null;
  isInert?: boolean;
  isStarting?: boolean;
  onOpenAuth: () => void;
  onOpenMultiplayer: () => void;
  onSignOut: () => void;
  onClose?: () => void;
  onStart: (profile: RunProfile) => void;
}

export function RunSetupModal({
  initialProfile,
  authUser,
  isInert = false,
  isStarting = false,
  onOpenAuth,
  onOpenMultiplayer,
  onSignOut,
  onClose,
  onStart,
}: RunSetupModalProps) {
  const [founderName, setFounderName] = useState(
    initialProfile?.founderName ?? authUser?.displayName ?? 'Founder',
  );
  const [companyName, setCompanyName] = useState(
    initialProfile?.companyName ?? 'NovaFlow AI',
  );
  const [industry, setIndustry] = useState<IndustryId>(
    initialProfile?.industry ?? 'saas_ai',
  );
  const [gameMode, setGameMode] = useState<GameMode>(
    initialProfile?.gameMode ?? 'standard',
  );
  const [difficulty, setDifficulty] = useState<DifficultyLevel>(
    initialProfile?.difficulty ?? 'standard',
  );
  const [error, setError] = useState<string | null>(null);
  const founderInputRef = useRef<HTMLInputElement>(null);
  const hasEditedFounderRef = useRef<boolean>(false);

  useEffect(() => {
    if (
      !initialProfile &&
      !hasEditedFounderRef.current &&
      authUser?.displayName
    ) {
      setFounderName(authUser.displayName);
    }
  }, [authUser?.displayName, initialProfile]);

  useEffect(() => {
    founderInputRef.current?.focus();
    founderInputRef.current?.select();
    if (!onClose) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape' && !isInert) onClose();
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isInert, onClose]);

  const handleSubmit = (e: FormEvent) => {
    e.preventDefault();
    const cleanFounder = founderName.trim();
    const cleanCompany = companyName.trim();

    if (!cleanFounder) {
      setError('Vui lòng nhập tên Founder.');
      return;
    }
    if (!cleanCompany) {
      setError('Vui lòng nhập tên Startup.');
      return;
    }

    setError(null);
    onStart({
      founderName: cleanFounder.slice(0, 80),
      companyName: cleanCompany.slice(0, 80),
      industry,
      gameMode,
      difficulty,
    });
  };

  return (
    <div
      inert={isInert || undefined}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-[var(--bg-overlay)] p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="run-setup-title"
    >
      <form
        onSubmit={handleSubmit}
        className="my-auto w-full max-w-2xl rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xl dark:shadow-none sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-3.5 py-2.5 text-xs">
          {authUser ? (
            <>
              <div className="flex items-center gap-2 text-emerald-700 dark:text-emerald-300">
                <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Đang đăng nhập:{' '}
                  <strong className="font-semibold text-[var(--text-primary)]">
                    {authUser.displayName}
                  </strong>
                  {authUser.email ? (
                    <span className="ml-1.5 text-[var(--text-secondary)]">
                      ({authUser.email})
                    </span>
                  ) : null}
                </span>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
              >
                <LogOut className="h-3 w-3" aria-hidden="true" />
                <span>Đăng xuất</span>
              </button>
            </>
          ) : (
            <>
              <span className="text-[var(--text-secondary)]">
                Chế độ Khách (Guest) — kết quả chỉ lên Bảng xếp hạng chung.
              </span>
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex items-center gap-1.5 rounded-md border border-emerald-200 bg-emerald-50 px-2.5 py-1 text-[11px] font-medium text-emerald-700 transition-colors hover:bg-emerald-100 dark:border-emerald-500/40 dark:bg-emerald-500/10 dark:text-emerald-300 dark:hover:bg-emerald-500/20"
              >
                <LogIn className="h-3 w-3" aria-hidden="true" />
                <span>Đăng nhập để lưu lịch sử ván chơi</span>
              </button>
            </>
          )}
        </div>

        <div className="mt-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-emerald-200 bg-emerald-50 text-emerald-600 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-400">
              <Rocket className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="run-setup-title"
                className="text-lg font-semibold text-[var(--text-primary)]"
              >
                Khởi tạo Startup mới
              </h2>
              <p className="text-xs text-[var(--text-secondary)]">
                Chọn ngành nghề chiến lược, nhập thông tin để ghi nhận bảng xếp hạng &amp; nhật ký 16 quý.
              </p>
            </div>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng hộp thoại khởi tạo"
              className="rounded-lg p-1.5 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="founder-name-input"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Tên Founder
            </label>
            <input
              ref={founderInputRef}
              id="founder-name-input"
              type="text"
              maxLength={80}
              value={founderName}
              onChange={(e) => {
                hasEditedFounderRef.current = true;
                setFounderName(e.target.value);
              }}
              placeholder="Ví dụ: Minh Nguyễn"
              className="mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-input)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>

          <div>
            <label
              htmlFor="company-name-input"
              className="block text-xs font-medium text-[var(--text-secondary)]"
            >
              Tên Startup
            </label>
            <input
              id="company-name-input"
              type="text"
              maxLength={80}
              value={companyName}
              onChange={(e) => setCompanyName(e.target.value)}
              placeholder="Ví dụ: NovaFlow AI"
              className="mt-1.5 w-full rounded-lg border border-[var(--border-strong)] bg-[var(--bg-input)] px-3 py-2 text-sm text-[var(--text-primary)] placeholder:text-[var(--text-muted)] focus:border-emerald-500 focus:outline-none focus:ring-2 focus:ring-emerald-500/20"
            />
          </div>
        </div>

        <fieldset className="mt-5">
          <legend className="text-xs font-medium text-[var(--text-secondary)]">
            Chọn ngành khởi nghiệp
          </legend>
          <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {INDUSTRY_LIST.map((item) => {
              const isSelected = industry === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setIndustry(item.id)}
                  className={`flex flex-col justify-between rounded-lg border p-3.5 text-left transition-colors focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 ${
                    isSelected
                      ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-500/10'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-[var(--text-primary)]">
                        {item.name}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-secondary)]">
                          {item.badge}
                        </span>
                        {isSelected && (
                          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-600 text-white dark:bg-emerald-500 dark:text-slate-950">
                            <Check className="h-3 w-3" aria-hidden="true" />
                          </span>
                        )}
                      </div>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-[var(--text-secondary)]">
                      {item.description}
                    </p>
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-2 border-t border-[var(--border-subtle)] pt-2 font-mono text-[11px] tabular-nums text-[var(--text-secondary)]">
                    <span className="text-emerald-600 dark:text-emerald-400">
                      Vốn: {formatCurrency(item.initialCash)}
                    </span>
                    <span className="text-amber-600 dark:text-amber-400">
                      Burn: {formatCurrency(Math.round(item.initialBaseBurnRate * item.burnBias))}
                    </span>
                    <span className="text-sky-600 dark:text-sky-400">
                      Users: {item.initialUsers}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="mt-4">
          <legend className="text-xs font-medium text-[var(--text-secondary)]">
            Chế độ chơi
          </legend>
          <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              aria-pressed={gameMode === 'standard'}
              onClick={() => setGameMode('standard')}
              className={`rounded-lg border p-3 text-left transition-colors ${
                gameMode === 'standard'
                  ? 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-500/10'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)]'
              }`}
            >
              <div className="text-xs font-semibold text-[var(--text-primary)]">
                Chế độ Chuẩn (16 Quý)
              </div>
              <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                Trụ vững qua 16 quý để định giá Exit hoặc IPO.
              </div>
            </button>
            <button
              type="button"
              aria-pressed={gameMode === 'endless'}
              onClick={() => setGameMode('endless')}
              className={`rounded-lg border p-3 text-left transition-colors ${
                gameMode === 'endless'
                  ? 'border-cyan-500 bg-cyan-50/70 dark:bg-cyan-500/10'
                  : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)]'
              }`}
            >
              <div className="text-xs font-semibold text-[var(--text-primary)]">
                Chế độ Vô tận (Endless Mode)
              </div>
              <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                Chơi không giới hạn quý · Chu kỳ vĩ mô xoay vòng mỗi 8 quý.
              </div>
            </button>
          </div>
        </fieldset>

        <fieldset className="mt-4">
          <legend className="text-xs font-medium text-[var(--text-secondary)]">
            Mức độ khó
          </legend>
          <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            {(['standard', 'hard'] as DifficultyLevel[]).map((level) => {
              const cfg = DIFFICULTY_CONFIG[level];
              const isSelected = difficulty === level;
              return (
                <button
                  key={level}
                  type="button"
                  aria-pressed={isSelected}
                  onClick={() => setDifficulty(level)}
                  className={`rounded-lg border p-3 text-left transition-colors ${
                    isSelected
                      ? level === 'hard'
                        ? 'border-rose-500 bg-rose-50/70 dark:bg-rose-500/10'
                        : 'border-emerald-500 bg-emerald-50/70 dark:bg-emerald-500/10'
                      : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] hover:border-[var(--border-strong)]'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-xs font-semibold text-[var(--text-primary)]">
                      {cfg.label}
                    </span>
                    {level === 'hard' && (
                      <span className="rounded border border-rose-300 bg-rose-100 px-1.5 py-0.5 text-[10px] font-semibold text-rose-700 dark:border-rose-500/40 dark:bg-rose-500/20 dark:text-rose-300">
                        Exit khắt khe
                      </span>
                    )}
                  </div>
                  <div className="mt-0.5 text-[11px] text-[var(--text-secondary)]">
                    {cfg.description}
                  </div>
                </button>
              );
            })}
          </div>
        </fieldset>

        {error && (
          <p role="alert" className="mt-3 text-xs font-medium text-rose-600 dark:text-rose-400">
            {error}
          </p>
        )}

        <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={onOpenMultiplayer}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-sky-200 bg-sky-50 px-4 py-2.5 text-xs font-semibold text-sky-700 transition-colors hover:bg-sky-100 dark:border-sky-500/40 dark:bg-sky-500/10 dark:text-sky-300 dark:hover:bg-sky-500/20"
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            <span>Chơi nhiều người (Realtime)</span>
          </button>
          <button
            type="submit"
            disabled={isStarting}
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-600 px-4 py-2.5 text-sm font-semibold text-white transition-colors hover:bg-emerald-500 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-500 disabled:cursor-not-allowed disabled:opacity-60 dark:bg-emerald-500 dark:text-slate-950 dark:hover:bg-emerald-400"
          >
            {isStarting ? (
              <>
                <Loader2 className="h-4 w-4 animate-spin" aria-hidden="true" />
                <span>Đang khởi tạo ván...</span>
              </>
            ) : (
              <span>Bắt đầu Quý 1</span>
            )}
          </button>
        </div>
      </form>
    </div>
  );
}
