import { useEffect, useRef, useState, type FormEvent } from 'react';
import { Check, LogIn, LogOut, Rocket, User, Users, X } from 'lucide-react';
import { INDUSTRY_LIST } from '../engine/constants';
import { formatCurrency } from '../engine/simulation';
import type { GameMode, IndustryId } from '../engine/types';
import type { AuthUser } from '../services/auth';
import type { RunProfile } from '../services/telemetry';

interface RunSetupModalProps {
  initialProfile: RunProfile | null;
  authUser: AuthUser | null;
  isInert?: boolean;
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
    });
  };

  return (
    <div
      inert={isInert || undefined}
      className="fixed inset-0 z-50 flex items-center justify-center overflow-y-auto bg-slate-950/85 p-4 backdrop-blur-xs"
      role="dialog"
      aria-modal="true"
      aria-labelledby="run-setup-title"
    >
      <form
        onSubmit={handleSubmit}
        className="my-auto w-full max-w-2xl rounded-xl border border-slate-700/80 bg-slate-900 p-5 sm:p-6"
      >
        <div className="flex flex-wrap items-center justify-between gap-2 rounded-lg border border-slate-800 bg-slate-950/90 px-3.5 py-2.5 text-xs">
          {authUser ? (
            <>
              <div className="flex items-center gap-2 text-emerald-300">
                <User className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                <span>
                  Đang đăng nhập:{' '}
                  <strong className="font-semibold text-zinc-100">
                    {authUser.displayName}
                  </strong>
                  {authUser.email ? (
                    <span className="ml-1.5 text-slate-400">
                      ({authUser.email})
                    </span>
                  ) : null}
                </span>
              </div>
              <button
                type="button"
                onClick={onSignOut}
                className="inline-flex items-center gap-1 rounded border border-slate-700 bg-slate-800 px-2 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:bg-slate-700 hover:text-zinc-100"
              >
                <LogOut className="h-3 w-3" aria-hidden="true" />
                <span>Đăng xuất</span>
              </button>
            </>
          ) : (
            <>
              <span className="text-slate-400">
                Chế độ Khách (Guest) — kết quả chỉ lên Bảng xếp hạng chung.
              </span>
              <button
                type="button"
                onClick={onOpenAuth}
                className="inline-flex items-center gap-1.5 rounded-md border border-emerald-500/40 bg-emerald-500/10 px-2.5 py-1 text-[11px] font-medium text-emerald-300 transition-colors hover:bg-emerald-500/20"
              >
                <LogIn className="h-3 w-3" aria-hidden="true" />
                <span>Đăng nhập để lưu lịch sử ván chơi</span>
              </button>
            </>
          )}
        </div>

        <div className="mt-4 flex items-start justify-between gap-3">
          <div className="flex items-center gap-3">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-lg border border-emerald-500/30 bg-emerald-500/10 text-emerald-400">
              <Rocket className="h-5 w-5" aria-hidden="true" />
            </div>
            <div>
              <h2
                id="run-setup-title"
                className="text-lg font-semibold text-zinc-50"
              >
                Khởi tạo Startup mới
              </h2>
              <p className="text-xs text-slate-400">
                Chọn ngành nghề chiến lược, nhập thông tin để ghi nhận bảng xếp hạng &amp; nhật ký 16 quý.
              </p>
            </div>
          </div>
          {onClose && (
            <button
              type="button"
              onClick={onClose}
              aria-label="Đóng hộp thoại khởi tạo"
              className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-zinc-100"
            >
              <X className="h-4 w-4" aria-hidden="true" />
            </button>
          )}
        </div>

        <div className="mt-5 grid grid-cols-1 gap-4 sm:grid-cols-2">
          <div>
            <label
              htmlFor="founder-name-input"
              className="block text-xs font-medium text-slate-300"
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
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-zinc-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>

          <div>
            <label
              htmlFor="company-name-input"
              className="block text-xs font-medium text-slate-300"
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
              className="mt-1.5 w-full rounded-lg border border-slate-700 bg-slate-950 px-3 py-2 text-sm text-zinc-100 placeholder:text-slate-500 focus:border-emerald-500 focus:outline-none"
            />
          </div>
        </div>

        <fieldset className="mt-5">
          <legend className="text-xs font-medium text-slate-300">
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
                      ? 'border-emerald-500 bg-emerald-500/10'
                      : 'border-slate-800 bg-slate-950/90 hover:border-slate-600'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between gap-2">
                      <span className="text-sm font-semibold text-zinc-100">
                        {item.name}
                      </span>
                      <div className="flex items-center gap-1.5">
                        <span className="rounded border border-slate-700 bg-slate-800 px-1.5 py-0.5 text-[10px] font-medium text-slate-300">
                          {item.badge}
                        </span>
                        {isSelected && (
                          <span className="flex h-4 w-4 items-center justify-center rounded-full bg-emerald-500 text-slate-950">
                            <Check className="h-3 w-3" aria-hidden="true" />
                          </span>
                        )}
                      </div>
                    </div>
                    <p className="mt-1.5 text-[11px] leading-relaxed text-slate-400">
                      {item.description}
                    </p>
                  </div>

                  <div className="mt-2.5 flex flex-wrap gap-2 border-t border-slate-800/80 pt-2 font-mono text-[11px] tabular-nums text-slate-300">
                    <span className="text-emerald-400">
                      Vốn: {formatCurrency(item.initialCash)}
                    </span>
                    <span className="text-amber-400">
                      Burn: {formatCurrency(Math.round(item.initialBaseBurnRate * item.burnBias))}
                    </span>
                    <span className="text-sky-400">
                      Users: {item.initialUsers}
                    </span>
                  </div>
                </button>
              );
            })}
          </div>
        </fieldset>

        <fieldset className="mt-4">
          <legend className="text-xs font-medium text-slate-300">
            Chế độ chơi
          </legend>
          <div className="mt-2 grid grid-cols-1 gap-2.5 sm:grid-cols-2">
            <button
              type="button"
              aria-pressed={gameMode === 'standard'}
              onClick={() => setGameMode('standard')}
              className={`rounded-lg border p-3 text-left transition-colors ${
                gameMode === 'standard'
                  ? 'border-emerald-500 bg-emerald-500/10'
                  : 'border-slate-800 bg-slate-950/90 hover:border-slate-600'
              }`}
            >
              <div className="text-xs font-semibold text-zinc-100">
                Chế độ Chuẩn (16 Quý)
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400">
                Trụ vững qua 16 quý để định giá Exit hoặc IPO.
              </div>
            </button>
            <button
              type="button"
              aria-pressed={gameMode === 'endless'}
              onClick={() => setGameMode('endless')}
              className={`rounded-lg border p-3 text-left transition-colors ${
                gameMode === 'endless'
                  ? 'border-cyan-500 bg-cyan-500/10'
                  : 'border-slate-800 bg-slate-950/90 hover:border-slate-600'
              }`}
            >
              <div className="text-xs font-semibold text-zinc-100">
                Chế độ Vô tận (Endless Mode)
              </div>
              <div className="mt-0.5 text-[11px] text-slate-400">
                Chơi không giới hạn quý · Chu kỳ vĩ mô xoay vòng mỗi 8 quý.
              </div>
            </button>
          </div>
        </fieldset>

        {error && (
          <p role="alert" className="mt-3 text-xs font-medium text-rose-400">
            {error}
          </p>
        )}

        <div className="mt-5 flex flex-col gap-2.5 sm:flex-row">
          <button
            type="button"
            onClick={onOpenMultiplayer}
            className="inline-flex min-h-11 items-center justify-center gap-2 rounded-lg border border-sky-500/40 bg-sky-500/10 px-4 py-2.5 text-xs font-semibold text-sky-300 transition-colors hover:bg-sky-500/20"
          >
            <Users className="h-4 w-4" aria-hidden="true" />
            <span>Chơi nhiều người (Realtime)</span>
          </button>
          <button
            type="submit"
            className="inline-flex min-h-11 flex-1 items-center justify-center gap-2 rounded-lg bg-emerald-500 px-4 py-2.5 text-sm font-semibold text-slate-950 transition-colors hover:bg-emerald-400 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-emerald-400"
          >
            Bắt đầu Quý 1
          </button>
        </div>
      </form>
    </div>
  );
}
