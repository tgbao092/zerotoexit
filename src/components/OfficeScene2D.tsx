import { useEffect, useId, useRef, useState } from 'react';
import {
  BarChart3,
  Briefcase,
  Building2,
  Cpu,
  Info,
  Landmark,
  TrendingUp,
  Volume2,
  VolumeX,
} from 'lucide-react';
import { MARKET_SENTIMENT_CONFIG } from '../engine/constants';
import { IPO_THRESHOLDS } from '../engine/difficulty';
import { formatCompactNumber, formatCurrency } from '../engine/simulation';
import { playSfx } from '../services/sfx';
import type {
  DepartmentHeadcount,
  Executive,
  GameMode,
  MarketSentimentId,
  QuarterSnapshot,
} from '../engine/types';

export type OfficeHotspotId =
  | 'c_level'
  | 'market_board'
  | 'product_eng'
  | 'sales_ops'
  | 'ipo_quarter';

export interface OfficeHotspotConfig {
  id: OfficeHotspotId;
  label: string;
  x: number; // % from left (0..100)
  y: number; // % from top (0..100)
}

/**
 * Editable hotspot coordinates (% relative to the 16:9 office image).
 * Adjust x/y here after cropping public/office/tier1..3.webp.
 */
export const OFFICE_HOTSPOTS: readonly OfficeHotspotConfig[] = [
  { id: 'c_level', label: 'Bàn C-Level', x: 17, y: 13 },
  { id: 'market_board', label: 'Bảng Thị trường', x: 54, y: 11 },
  { id: 'product_eng', label: 'Sản phẩm & Kỹ thuật', x: 82, y: 40 },
  { id: 'sales_ops', label: 'Kinh doanh & Vận hành', x: 19, y: 84 },
  { id: 'ipo_quarter', label: 'Trạng thái IPO / Quý', x: 78, y: 78 },
] as const;

export type OfficeTier = 1 | 2 | 3;

export const OFFICE_TIER_2_VALUATION = 1_500_000;
export const OFFICE_TIER_2_REVENUE = 70_000;
export const OFFICE_TIER_2_QUARTER = 7;
export const OFFICE_TIER_3_QUARTER = 13;

export const OFFICE_TIER_META: Record<
  OfficeTier,
  { src: string; title: string; subtitle: string; alt: string }
> = {
  1: {
    src: '/office/tier1.webp',
    title: 'Startup Coworking',
    subtitle: 'Văn phòng khởi nghiệp gọn nhẹ',
    alt: 'Mặt bằng văn phòng cấp 1: không gian coworking của startup giai đoạn đầu',
  },
  2: {
    src: '/office/tier2.webp',
    title: 'Growth Office',
    subtitle: 'Văn phòng tăng trưởng quy mô vừa',
    alt: 'Mặt bằng văn phòng cấp 2: văn phòng tăng trưởng có các khu phòng ban riêng',
  },
  3: {
    src: '/office/tier3.webp',
    title: 'IPO Headquarters',
    subtitle: 'Trụ sở chính tiền niêm yết',
    alt: 'Mặt bằng văn phòng cấp 3: trụ sở HQ quy mô lớn sẵn sàng IPO',
  },
};

const FUNDING_ROUND_LABELS = ['Bootstrap', 'Angel', 'Seed', 'Series A'] as const;

export interface OfficeTierInput {
  valuation: number;
  revenue: number;
  quarter: number;
  hasIpoed: boolean;
}

export function computeRawOfficeTier(input: OfficeTierInput): OfficeTier {
  if (
    input.valuation >= IPO_THRESHOLDS.endgameAcquisitionValuation ||
    input.hasIpoed ||
    input.quarter >= OFFICE_TIER_3_QUARTER
  ) {
    return 3;
  }
  if (
    input.valuation >= OFFICE_TIER_2_VALUATION ||
    input.revenue >= OFFICE_TIER_2_REVENUE ||
    input.quarter >= OFFICE_TIER_2_QUARTER
  ) {
    return 2;
  }
  return 1;
}

export function resolveMonotonicOfficeTier(
  prevTier: OfficeTier,
  input: OfficeTierInput,
): OfficeTier {
  return Math.max(prevTier, computeRawOfficeTier(input)) as OfficeTier;
}

export function computeOfficeTierFromState(
  input: OfficeTierInput & {
    history?: Pick<QuarterSnapshot, 'valuation' | 'revenue' | 'quarter'>[];
  },
): OfficeTier {
  let peak: OfficeTier = 1;
  if (input.history) {
    for (const snap of input.history) {
      peak = resolveMonotonicOfficeTier(peak, {
        valuation: snap.valuation,
        revenue: snap.revenue,
        quarter: snap.quarter,
        hasIpoed: false,
      });
    }
  }
  return resolveMonotonicOfficeTier(peak, input);
}

export interface OfficeTierTrack {
  sessionKey: string;
  tier: OfficeTier;
}

export function shouldTriggerTierUpgrade(
  prev: OfficeTierTrack | null,
  next: OfficeTierTrack,
): boolean {
  return (
    prev !== null &&
    prev.sessionKey === next.sessionKey &&
    next.tier > prev.tier
  );
}

/**
 * Keeps office tier monotonically non-decreasing within a single run/room session,
 * and resets immediately whenever sessionKey changes (new run or room switch).
 */
export function useMonotonicOfficeTier(
  sessionKey: string,
  input: OfficeTierInput & {
    history?: Pick<QuarterSnapshot, 'valuation' | 'revenue' | 'quarter'>[];
  },
): OfficeTier {
  const snapshotTier = computeOfficeTierFromState(input);
  const [tracked, setTracked] = useState<{ key: string; tier: OfficeTier }>({
    key: sessionKey,
    tier: snapshotTier,
  });

  const effectiveTier =
    tracked.key === sessionKey
      ? (Math.max(tracked.tier, snapshotTier) as OfficeTier)
      : snapshotTier;

  useEffect(() => {
    setTracked((prev) => {
      if (prev.key !== sessionKey) {
        return { key: sessionKey, tier: snapshotTier };
      }
      const next = Math.max(prev.tier, snapshotTier) as OfficeTier;
      return next === prev.tier ? prev : { key: sessionKey, tier: next };
    });
  }, [sessionKey, snapshotTier]);

  return effectiveTier;
}

export interface MarketSentimentMeta {
  label: string;
  summary: string;
  dotColor: string;
  toneClass: string;
}

export function getMarketSentimentMeta(
  sentiment: MarketSentimentId | null,
): MarketSentimentMeta {
  if (sentiment === 'tech_wave') {
    return {
      label: MARKET_SENTIMENT_CONFIG.tech_wave.shortLabel,
      summary: MARKET_SENTIMENT_CONFIG.tech_wave.effectSummary,
      dotColor: 'var(--status-info)',
      toneClass: 'tone-info',
    };
  }
  if (sentiment === 'capital_boom') {
    return {
      label: MARKET_SENTIMENT_CONFIG.capital_boom.shortLabel,
      summary: MARKET_SENTIMENT_CONFIG.capital_boom.effectSummary,
      dotColor: 'var(--status-positive)',
      toneClass: 'tone-positive',
    };
  }
  if (sentiment === 'macro_caution') {
    return {
      label: MARKET_SENTIMENT_CONFIG.macro_caution.shortLabel,
      summary: MARKET_SENTIMENT_CONFIG.macro_caution.effectSummary,
      dotColor: 'var(--status-warning)',
      toneClass: 'tone-warning',
    };
  }
  return {
    label: 'Trung lập',
    summary: 'Thị trường ổn định, chưa có xu hướng tin tức nổi bật.',
    dotColor: 'var(--text-muted)',
    toneClass:
      'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]',
  };
}

interface OfficeScene2DProps {
  tier: OfficeTier;
  sessionKey?: string;
  quarter: number;
  maxQuarters: number;
  gameMode: GameMode;
  hasIpoed: boolean;
  ipoTicker: string | null;
  canIpo: boolean;
  ipoTargetValuation?: number;
  fundingRound: number;
  executives: Executive[];
  departments: DepartmentHeadcount;
  users: number;
  revenue: number;
  marketSentiment: MarketSentimentId | null;
  sfxMuted?: boolean;
  onToggleSfx?: () => void;
  onOpenExecutives: () => void;
  onOpenMarket: () => void;
  onOpenActions: () => void;
  onOpenIpoOrQuarter: () => void;
}

export function OfficeScene2D({
  tier,
  sessionKey = 'default',
  quarter,
  maxQuarters,
  gameMode,
  hasIpoed,
  ipoTicker,
  canIpo,
  ipoTargetValuation = IPO_THRESHOLDS.minValuation,
  fundingRound,
  executives,
  departments,
  users,
  revenue,
  marketSentiment,
  sfxMuted = false,
  onToggleSfx,
  onOpenExecutives,
  onOpenMarket,
  onOpenActions,
  onOpenIpoOrQuarter,
}: OfficeScene2DProps) {
  const [failedSrc, setFailedSrc] = useState<string | null>(null);
  const [tierInfoOpen, setTierInfoOpen] = useState(false);
  const [leavingTier, setLeavingTier] = useState<OfficeTier | null>(null);
  const [leavingFading, setLeavingFading] = useState(false);
  const [badgeHighlight, setBadgeHighlight] = useState(false);
  const tierPopoverRef = useRef<HTMLDivElement>(null);
  const tierButtonRef = useRef<HTMLButtonElement>(null);
  const prevVisualTierRef = useRef<OfficeTierTrack>({ sessionKey, tier });
  const tierInfoId = useId();
  const tierMeta = OFFICE_TIER_META[tier];
  const showFallback = failedSrc === tierMeta.src;

  useEffect(() => {
    if (!tierInfoOpen) return;
    const handleKeyDown = (event: KeyboardEvent) => {
      if (event.key === 'Escape') {
        setTierInfoOpen(false);
        tierButtonRef.current?.focus();
      }
    };
    const handlePointerDown = (event: PointerEvent) => {
      if (
        tierPopoverRef.current &&
        !tierPopoverRef.current.contains(event.target as Node)
      ) {
        setTierInfoOpen(false);
      }
    };
    document.addEventListener('keydown', handleKeyDown);
    document.addEventListener('pointerdown', handlePointerDown);
    return () => {
      document.removeEventListener('keydown', handleKeyDown);
      document.removeEventListener('pointerdown', handlePointerDown);
    };
  }, [tierInfoOpen]);

  useEffect(() => {
    const prev = prevVisualTierRef.current;
    const next: OfficeTierTrack = { sessionKey, tier };
    prevVisualTierRef.current = next;

    if (prev.sessionKey !== next.sessionKey) {
      setLeavingTier(null);
      setLeavingFading(false);
      setBadgeHighlight(false);
      return;
    }

    if (!shouldTriggerTierUpgrade(prev, next)) return;

    setBadgeHighlight(true);
    const highlightTimer = window.setTimeout(() => {
      setBadgeHighlight(false);
    }, 1400);

    const prefersReducedMotion =
      typeof window !== 'undefined' &&
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;

    if (prefersReducedMotion) {
      return () => window.clearTimeout(highlightTimer);
    }

    setLeavingTier(prev.tier);
    setLeavingFading(false);
    const rafId = window.requestAnimationFrame(() => {
      setLeavingFading(true);
    });
    const fadeTimer = window.setTimeout(() => {
      setLeavingTier(null);
      setLeavingFading(false);
    }, 550);

    return () => {
      window.clearTimeout(highlightTimer);
      window.cancelAnimationFrame(rafId);
      window.clearTimeout(fadeTimer);
    };
  }, [sessionKey, tier]);

  const roundLabel =
    FUNDING_ROUND_LABELS[
      Math.max(0, Math.min(FUNDING_ROUND_LABELS.length - 1, fundingRound))
    ];
  const sentimentMeta = getMarketSentimentMeta(marketSentiment);
  const executiveRoles =
    executives.length > 0
      ? executives.map((e) => e.role).join(' · ')
      : 'Chưa tuyển';
  const quarterText =
    gameMode === 'endless' ? `Q${quarter} · Vô tận` : `Q${quarter}/${maxQuarters}`;
  const ipoStatusText = hasIpoed
    ? ipoTicker
      ? `Đã IPO · ${ipoTicker}`
      : 'Đã IPO'
    : canIpo
      ? 'Sẵn sàng IPO'
      : 'Chưa IPO';
  const ipoToneClass = hasIpoed
    ? 'tone-valuation'
    : canIpo
      ? 'tone-warning'
      : 'border-[var(--border-subtle)] bg-[var(--bg-subtle)] text-[var(--text-secondary)]';
  const tierTooltip =
    tier === 3
      ? `Mốc văn phòng Cấp 3: định giá ≥ ${formatCurrency(IPO_THRESHOLDS.endgameAcquisitionValuation)} (trụ sở tiền IPO), khác mục tiêu IPO chính ${formatCurrency(ipoTargetValuation)} ở thanh bên.`
      : `Mốc nâng cấp văn phòng: Cấp 2 từ ${formatCurrency(OFFICE_TIER_2_VALUATION)} · Cấp 3 từ ${formatCurrency(IPO_THRESHOLDS.endgameAcquisitionValuation)} (hình ảnh trụ sở, khác mục tiêu IPO chính ${formatCurrency(ipoTargetValuation)} ở thanh bên).`;

  const renderHotspotContent = (id: OfficeHotspotId) => {
    switch (id) {
      case 'c_level':
        return {
          icon: (
            <Briefcase
              className="h-3.5 w-3.5 shrink-0 text-[var(--status-positive)]"
              aria-hidden="true"
            />
          ),
          value: `${executives.length}/3 C-Level`,
          title: `Bàn C-Level (${executiveRoles}) — Mở bảng quản trị C-Level & phòng ban`,
          onClick: onOpenExecutives,
          ariaLabel: `Bàn C-Level: ${executives.length}/3 nhân sự cấp cao (${executiveRoles}). Nhấn để mở quản lý C-Level.`,
        };
      case 'market_board':
        return {
          icon: (
            <TrendingUp
              className="h-3.5 w-3.5 shrink-0 text-[var(--status-info)]"
              aria-hidden="true"
            />
          ),
          value: sentimentMeta.label,
          badge: (
            <span
              className="h-2 w-2 shrink-0 rounded-full"
              style={{ backgroundColor: sentimentMeta.dotColor }}
              aria-hidden="true"
            />
          ),
          title: `Xem đối thủ & thị phần — Tâm lý thị trường (${sentimentMeta.label}): ${sentimentMeta.summary}`,
          onClick: onOpenMarket,
          ariaLabel: `Bảng Thị trường: ${sentimentMeta.label}. Nhấn để mở tab Thị trường.`,
        };
      case 'product_eng':
        return {
          icon: (
            <Cpu
              className="h-3.5 w-3.5 shrink-0 text-[var(--accent-primary)]"
              aria-hidden="true"
            />
          ),
          value: `${departments.engineers} KS · ${formatCompactNumber(users)} user`,
          title: 'R&D & tăng trưởng SP — Chuyển sang tab Thẻ hành động để phát triển sản phẩm',
          onClick: onOpenActions,
          ariaLabel: `Sản phẩm & Kỹ thuật: ${departments.engineers} kỹ sư, ${formatCompactNumber(users)} người dùng. Nhấn để mở Thẻ hành động.`,
        };
      case 'sales_ops':
        return {
          icon: (
            <BarChart3
              className="h-3.5 w-3.5 shrink-0 text-[var(--status-valuation)]"
              aria-hidden="true"
            />
          ),
          value: `${departments.sales} KD · ${departments.ops} VH · ${formatCurrency(revenue)}/Q`,
          title: 'Hợp đồng & vận hành — Chuyển sang tab Thẻ hành động để quản lý doanh thu & vận hành',
          onClick: onOpenActions,
          ariaLabel: `Kinh doanh & Vận hành: ${departments.sales} Kinh doanh, ${departments.ops} Vận hành, doanh thu ${formatCurrency(revenue)} mỗi quý. Nhấn để mở Thẻ hành động.`,
        };
      case 'ipo_quarter':
        return {
          icon: (
            <Landmark
              className="h-3.5 w-3.5 shrink-0 text-[var(--status-warning)]"
              aria-hidden="true"
            />
          ),
          value: quarterText,
          pill: (
            <span
              className={`shrink-0 rounded border px-1.5 py-0.5 text-[9px] font-semibold leading-none ${ipoToneClass}`}
            >
              {ipoStatusText}
            </span>
          ),
          title: hasIpoed
            ? 'Đã niêm yết IPO — Mở Chỉ số & Biểu đồ để theo dõi sau IPO'
            : 'Xem điều kiện IPO — Mở trạng thái & điều kiện đăng ký IPO',
          onClick: onOpenIpoOrQuarter,
          ariaLabel: hasIpoed
            ? `Trạng thái IPO / Quý: ${quarterText}, ${ipoStatusText}. Nhấn để mở Chỉ số & Biểu đồ.`
            : `Trạng thái IPO / Quý: ${quarterText}, ${ipoStatusText}. Nhấn để xem điều kiện IPO.`,
        };
    }
  };

  return (
    <section
      aria-label="Mặt bằng văn phòng 2D"
      className="flex min-h-0 flex-1 flex-col gap-1.5"
    >
      {/* Slim stage header above the canvas (no Cash/Valuation duplication) */}
      <div className="flex shrink-0 items-center justify-between gap-2 rounded-md border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2.5 py-1 text-[11px] font-semibold text-[var(--text-primary)]">
        <div ref={tierPopoverRef} className="relative min-w-0">
          <button
            ref={tierButtonRef}
            type="button"
            aria-expanded={tierInfoOpen}
            aria-controls={tierInfoId}
            onClick={() => setTierInfoOpen((open) => !open)}
            className={`flex max-w-full cursor-pointer items-center gap-1.5 rounded border px-1.5 py-0.5 text-left transition-colors duration-300 focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] motion-reduce:transition-none ${
              badgeHighlight
                ? 'border-[var(--accent-cyan)] bg-[color-mix(in_srgb,var(--accent-cyan)_14%,var(--bg-surface))] shadow-[var(--glow-primary)]'
                : 'border-transparent hover:bg-[var(--bg-subtle)]'
            }`}
          >
            <Building2
              className="h-3.5 w-3.5 shrink-0 text-[var(--accent-cyan)]"
              aria-hidden="true"
            />
            <span className="truncate">
              Cấp {tier} · {tierMeta.title}
            </span>
            <Info
              className="h-3 w-3 shrink-0 text-[var(--text-muted)]"
              aria-hidden="true"
            />
            <span className="sr-only">Xem chi tiết mốc nâng cấp văn phòng</span>
          </button>

          {tierInfoOpen && (
            <div
              id={tierInfoId}
              role="region"
              aria-label="Mốc nâng cấp văn phòng"
              className="absolute left-0 top-full z-30 mt-1.5 w-[min(320px,calc(100vw-2rem))] rounded-md border border-[var(--border-strong)] bg-[var(--bg-surface)] p-2.5 text-[11px] font-normal leading-relaxed text-[var(--text-secondary)] shadow-md"
            >
              <div className="mb-1 font-semibold text-[var(--text-primary)]">
                Cấp {tier} · {tierMeta.title}
              </div>
              <p>{tierTooltip}</p>
            </div>
          )}
        </div>

        <div className="flex shrink-0 items-center gap-1.5">
          {onToggleSfx && (
            <button
              type="button"
              aria-pressed={sfxMuted}
              aria-label={
                sfxMuted ? 'Bật âm thanh hiệu ứng' : 'Tắt âm thanh hiệu ứng'
              }
              title={sfxMuted ? 'Đang tắt âm thanh SFX' : 'Đang bật âm thanh SFX'}
              onClick={onToggleSfx}
              className="inline-flex cursor-pointer items-center gap-1 rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-1.5 py-0.5 text-[10px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)]"
            >
              {sfxMuted ? (
                <VolumeX className="h-3 w-3 shrink-0" aria-hidden="true" />
              ) : (
                <Volume2 className="h-3 w-3 shrink-0" aria-hidden="true" />
              )}
              <span className="hidden sm:inline">
                {sfxMuted ? 'Tắt tiếng' : 'Âm thanh'}
              </span>
            </button>
          )}
          <span className="shrink-0 rounded border border-[var(--border-subtle)] bg-[var(--bg-subtle)] px-1.5 py-0.5 font-mono text-[10px] font-medium text-[var(--text-secondary)]">
            {roundLabel}
          </span>
        </div>
      </div>

      <div className="relative flex min-h-0 flex-1 items-center justify-center lg:[container-type:size]">
        <div className="relative aspect-video w-full overflow-hidden rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] lg:h-[min(100cqh,calc(100cqw*9/16))] lg:w-[min(100cqw,calc(100cqh*16/9))]">
          {showFallback ? (
            <div
              role="img"
              aria-label={tierMeta.alt}
              className="flex h-full w-full items-center justify-center bg-[var(--bg-elevated)]"
              style={{
                backgroundImage:
                  'linear-gradient(to right, color-mix(in srgb, var(--border-subtle) 65%, transparent) 1px, transparent 1px), linear-gradient(to bottom, color-mix(in srgb, var(--border-subtle) 65%, transparent) 1px, transparent 1px)',
                backgroundSize: '36px 36px',
              }}
            >
              <div className="pointer-events-none flex flex-col items-center gap-1 rounded-lg border border-dashed border-[var(--border-strong)] bg-[color-mix(in_srgb,var(--bg-surface)_90%,transparent)] px-4 py-3 text-center backdrop-blur-xs">
                <Building2
                  className="h-6 w-6 text-[var(--text-muted)]"
                  aria-hidden="true"
                />
                <span className="text-xs font-semibold text-[var(--text-primary)]">
                  Cấp {tier} · {tierMeta.title}
                </span>
                <span className="font-mono text-[10px] text-[var(--text-muted)]">
                  Chưa có ảnh nền: {tierMeta.src}
                </span>
              </div>
            </div>
          ) : (
            <>
              <img
                src={tierMeta.src}
                alt={tierMeta.alt}
                draggable={false}
                onError={() => setFailedSrc(tierMeta.src)}
                className="h-full w-full select-none object-cover"
              />
              {leavingTier !== null &&
                failedSrc !== OFFICE_TIER_META[leavingTier].src && (
                  <img
                    src={OFFICE_TIER_META[leavingTier].src}
                    alt=""
                    aria-hidden="true"
                    draggable={false}
                    className={`pointer-events-none absolute inset-0 h-full w-full select-none object-cover transition-opacity duration-500 motion-reduce:transition-none ${
                      leavingFading ? 'opacity-0' : 'opacity-100'
                    }`}
                  />
                )}
            </>
          )}

          {/* 5 interactive hotspot overlays */}
          {OFFICE_HOTSPOTS.map((spot) => {
            const content = renderHotspotContent(spot.id);
            return (
              <button
                key={spot.id}
                type="button"
                title={content.title}
                aria-label={content.ariaLabel}
                onClick={() => {
                  playSfx('hotspot');
                  content.onClick();
                }}
                style={{ left: `${spot.x}%`, top: `${spot.y}%` }}
                className="group absolute z-10 flex min-h-[34px] max-w-[145px] -translate-x-1/2 -translate-y-1/2 cursor-pointer items-center gap-1.5 rounded-full border border-[var(--border-strong)] bg-[color-mix(in_srgb,var(--bg-surface)_90%,transparent)] px-2.5 py-1 text-left shadow-sm backdrop-blur-md transition-colors duration-200 hover:border-[var(--accent-primary)] hover:bg-[var(--bg-surface)] hover:shadow-[var(--glow-primary)] focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-[var(--accent-primary)] sm:max-w-[205px] sm:px-3"
              >
                {content.icon}
                <div className="min-w-0 flex-1">
                  <div className="flex items-center gap-1">
                    <span className="truncate text-[9px] font-semibold uppercase tracking-wide leading-none text-[var(--text-secondary)] transition-colors group-hover:text-[var(--text-primary)]">
                      {spot.label}
                    </span>
                    {content.badge}
                  </div>
                  <div className="mt-0.5 flex items-center gap-1">
                    <span className="truncate font-mono tabular-nums text-[11px] font-bold leading-tight text-[var(--text-primary)]">
                      {content.value}
                    </span>
                    {content.pill}
                  </div>
                </div>
              </button>
            );
          })}
        </div>
      </div>
    </section>
  );
}
