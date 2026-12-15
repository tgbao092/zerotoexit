import { useCallback, useEffect, useState } from 'react';
import { Activity, ExternalLink, Newspaper, RefreshCw, X } from 'lucide-react';
import { MARKET_SENTIMENT_CONFIG } from '../engine/constants';
import { computeMarketSentiment } from '../engine/simulation';
import type { MarketNewsSnapshot, MarketSentimentId } from '../engine/types';
import {
  FALLBACK_MARKET_NEWS,
  fetchMarketNews,
  type MarketNewsItem,
  type NewsTag,
} from '../services/news';
import { SENTIMENT_BADGE_CLASSES } from '../services/theme';

const TAG_CLASS: Record<NewsTag, string> = {
  'Vĩ mô':
    'border-amber-200 bg-amber-50 text-amber-800 dark:border-amber-500/30 dark:bg-amber-500/10 dark:text-amber-300',
  'Công nghệ & AI':
    'border-cyan-200 bg-cyan-50 text-cyan-700 dark:border-cyan-500/30 dark:bg-cyan-500/10 dark:text-cyan-300',
  'Thị trường vốn':
    'border-emerald-200 bg-emerald-50 text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300',
};

function formatVietnamTime(isoString: string | null): string | null {
  if (!isoString) return null;
  const date = new Date(isoString);
  if (Number.isNaN(date.getTime())) return null;
  return new Intl.DateTimeFormat('vi-VN', {
    hour: '2-digit',
    minute: '2-digit',
    timeZone: 'Asia/Ho_Chi_Minh',
  }).format(date);
}

interface MarketNewsTickerProps {
  onSentimentChange?: (sentiment: MarketSentimentId) => void;
  onNewsSnapshotChange?: (snapshot: MarketNewsSnapshot) => void;
  lockedNewsSnapshot?: MarketNewsSnapshot | null;
}

export function MarketNewsTicker({
  onSentimentChange,
  onNewsSnapshotChange,
  lockedNewsSnapshot,
}: MarketNewsTickerProps) {
  const [items, setItems] = useState<MarketNewsItem[]>(FALLBACK_MARKET_NEWS);
  const [isLive, setIsLive] = useState(false);
  const [fetchedAt, setFetchedAt] = useState<string | null>(null);
  const [fallbackReason, setFallbackReason] = useState<string | null>(null);
  const [isRefreshing, setIsRefreshing] = useState(false);
  const [activeIndex, setActiveIndex] = useState(0);
  const [showDigest, setShowDigest] = useState(false);

  const sentiment = computeMarketSentiment(items);
  const sentimentCfg = MARKET_SENTIMENT_CONFIG[sentiment];
  const activeSentimentId = lockedNewsSnapshot?.sentiment ?? sentiment;
  const activeSentimentCfg = MARKET_SENTIMENT_CONFIG[activeSentimentId];

  useEffect(() => {
    onSentimentChange?.(sentiment);
    const lead =
      items.find(
        (it) =>
          (sentiment === 'tech_wave' && it.tag === 'Công nghệ & AI') ||
          (sentiment === 'capital_boom' && it.tag === 'Thị trường vốn') ||
          (sentiment === 'macro_caution' && it.tag === 'Vĩ mô'),
      ) ?? items[0];
    if (lead) {
      onNewsSnapshotChange?.({
        sentiment,
        headline: lead.title,
        source: lead.source,
        tag: lead.tag,
        capturedAt: fetchedAt ?? new Date().toISOString(),
      });
    }
  }, [fetchedAt, items, onNewsSnapshotChange, onSentimentChange, sentiment]);

  const loadNews = useCallback(async (forceRefresh = false) => {
    setIsRefreshing(true);
    const res = await fetchMarketNews(forceRefresh);
    setItems(res.items);
    setIsLive(res.isLive);
    setFetchedAt(res.fetchedAt ?? null);
    setFallbackReason(res.fallbackReason ?? null);
    setActiveIndex(0);
    setIsRefreshing(false);
  }, []);

  useEffect(() => {
    void loadNews(false);
  }, [loadNews]);

  useEffect(() => {
    if (items.length <= 1) return;
    const timer = setInterval(() => {
      setActiveIndex((prev) => (prev + 1) % items.length);
    }, 6500);
    return () => clearInterval(timer);
  }, [items.length]);

  useEffect(() => {
    if (!showDigest) return;
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setShowDigest(false);
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [showDigest]);

  const handleManualRefresh = () => {
    if (isRefreshing) return;
    void loadNews(true);
  };

  const current = items[activeIndex] ?? items[0];
  const updatedTimeLabel = formatVietnamTime(fetchedAt);

  return (
    <>
      <div className="border-b border-[var(--border-subtle)] bg-[var(--bg-surface)]/90 px-3 py-1.5 sm:px-6 sm:py-2">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 text-xs sm:gap-3">
          <div className="flex min-w-0 flex-1 items-center gap-2 sm:gap-2.5">
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded border border-emerald-200 bg-emerald-50 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-700 dark:border-emerald-500/30 dark:bg-emerald-500/10 dark:text-emerald-300">
              <Newspaper className="h-3 w-3" aria-hidden="true" />
              <span className="sm:hidden">{isLive ? 'Live' : 'Wire'}</span>
              <span className="hidden sm:inline">{isLive ? 'VN Market Live' : 'VN Market Wire'}</span>
            </span>
            {current && (
              <button
                type="button"
                onClick={() => setShowDigest(true)}
                className="flex min-w-0 flex-1 items-center gap-2 text-left text-[var(--text-primary)] transition-colors hover:text-emerald-600 dark:hover:text-emerald-300"
              >
                <span
                  className={`hidden shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-medium sm:inline-block ${TAG_CLASS[current.tag]}`}
                >
                  {current.tag}
                </span>
                <span className="min-w-0 truncate font-medium">{current.title}</span>
                <span className="hidden shrink-0 text-[11px] text-[var(--text-muted)] sm:inline">
                  — {current.source}
                </span>
              </button>
            )}
          </div>

          <div className="flex shrink-0 items-center gap-1.5">
            <span
              title={`${sentimentCfg.label}: ${sentimentCfg.effectSummary}`}
              className={`hidden items-center gap-1 rounded border px-2 py-0.5 text-[10px] font-medium md:inline-flex ${SENTIMENT_BADGE_CLASSES[sentiment]}`}
            >
              <Activity className="h-3 w-3" aria-hidden="true" />
              <span>{sentimentCfg.shortLabel}</span>
            </span>
            <button
              type="button"
              disabled={isRefreshing}
              onClick={handleManualRefresh}
              aria-label="Làm mới tin thị trường"
              title="Làm mới tin mới nhất"
              className="inline-flex items-center justify-center rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-1.5 text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] disabled:cursor-not-allowed disabled:opacity-50"
            >
              <RefreshCw
                className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin text-emerald-500 dark:text-emerald-400' : ''}`}
                aria-hidden="true"
              />
            </button>
            <button
              type="button"
              onClick={() => setShowDigest(true)}
              className="whitespace-nowrap rounded border border-[var(--border-subtle)] bg-[var(--bg-surface)] px-2 py-1 text-[11px] font-medium text-[var(--text-secondary)] transition-colors hover:border-[var(--border-strong)] hover:text-[var(--text-primary)] sm:px-2.5"
            >
              <span className="sm:hidden">Tin ({items.length})</span>
              <span className="hidden sm:inline">Xem bảng tin ({items.length})</span>
            </button>
          </div>
        </div>
      </div>

      {showDigest && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-[var(--bg-overlay)] p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="news-digest-title"
        >
          <div className="my-auto w-full max-w-2xl rounded-xl border border-[var(--border-subtle)] bg-[var(--bg-surface)] p-5 shadow-xl dark:shadow-none sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="news-digest-title"
                  className="text-base font-semibold text-[var(--text-primary)]"
                >
                  Bảng tin Kinh tế - Tài chính Việt Nam
                </h2>
                <p className="mt-0.5 text-xs text-[var(--text-secondary)]">
                  Tổng hợp từ VnExpress, VnEconomy, CafeF ·{' '}
                  {isLive ? (
                    <span className="text-emerald-600 dark:text-emerald-300">
                      Dữ liệu trực tiếp
                      {updatedTimeLabel ? ` · Cập nhật ${updatedTimeLabel}` : ''}
                    </span>
                  ) : (
                    `Bản tin mẫu${fallbackReason ? ` (${fallbackReason})` : ''}`
                  )}
                </p>
                <div
                  className={`mt-2 inline-flex flex-wrap items-center gap-1.5 rounded-md border px-2.5 py-1 text-[11px] ${SENTIMENT_BADGE_CLASSES[activeSentimentId]}`}
                >
                  <Activity className="h-3.5 w-3.5 shrink-0" aria-hidden="true" />
                  <span className="font-semibold">
                    {lockedNewsSnapshot
                      ? `Snapshot ván chơi: ${activeSentimentCfg.label}`
                      : `Tâm lý Thị trường hôm nay: ${activeSentimentCfg.label}`}
                  </span>
                  <span className="opacity-85">
                    ({activeSentimentCfg.effectSummary})
                  </span>
                </div>
                {lockedNewsSnapshot && (
                  <p className="mt-1 text-[11px] text-[var(--text-secondary)]">
                    Tin chốt lúc vào ván: &ldquo;{lockedNewsSnapshot.headline}&rdquo; —{' '}
                    {lockedNewsSnapshot.source}
                  </p>
                )}
              </div>
              <div className="flex shrink-0 items-center gap-1.5">
                <button
                  type="button"
                  disabled={isRefreshing}
                  onClick={handleManualRefresh}
                  className="inline-flex items-center gap-1.5 rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-elevated)] px-2.5 py-1.5 text-xs font-medium text-[var(--text-primary)] transition-colors hover:border-[var(--border-strong)] disabled:cursor-not-allowed disabled:opacity-50"
                >
                  <RefreshCw
                    className={`h-3.5 w-3.5 ${isRefreshing ? 'animate-spin text-emerald-500 dark:text-emerald-400' : ''}`}
                    aria-hidden="true"
                  />
                  <span>{isRefreshing ? 'Đang tải...' : 'Làm mới'}</span>
                </button>
                <button
                  type="button"
                  onClick={() => setShowDigest(false)}
                  aria-label="Đóng bảng tin"
                  className="rounded-lg p-1.5 text-[var(--text-secondary)] transition-colors hover:bg-[var(--bg-elevated)] hover:text-[var(--text-primary)]"
                >
                  <X className="h-4 w-4" aria-hidden="true" />
                </button>
              </div>
            </div>

            <div className="mt-4 max-h-[65dvh] space-y-3 overflow-y-auto pr-1">
              {items.map((item) => (
                <article
                  key={item.id}
                  className="rounded-lg border border-[var(--border-subtle)] bg-[var(--bg-subtle)] p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`rounded border px-2 py-0.5 text-[10px] font-medium ${TAG_CLASS[item.tag]}`}
                    >
                      {item.tag}
                    </span>
                    <span className="text-[11px] text-[var(--text-muted)]">
                      {item.source}
                    </span>
                  </div>
                  <h3 className="mt-2 text-sm font-semibold text-[var(--text-primary)]">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-[var(--text-secondary)]">
                    {item.summary}
                  </p>
                  {!item.isFallback && item.link ? (
                    <a
                      href={item.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2.5 inline-flex items-center gap-1 text-xs font-medium text-emerald-600 hover:text-emerald-500 dark:text-emerald-400 dark:hover:text-emerald-300"
                    >
                      <span>Đọc bài gốc</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  ) : (
                    <span className="mt-2.5 inline-block text-[11px] text-[var(--text-muted)]">
                      Bản tin mẫu (offline)
                    </span>
                  )}
                </article>
              ))}
            </div>
          </div>
        </div>
      )}
    </>
  );
}
