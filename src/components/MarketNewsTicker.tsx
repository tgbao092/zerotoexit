import { useEffect, useState } from 'react';
import { ExternalLink, Newspaper, X } from 'lucide-react';
import {
  FALLBACK_MARKET_NEWS,
  fetchMarketNews,
  type MarketNewsItem,
  type NewsTag,
} from '../services/news';

const TAG_CLASS: Record<NewsTag, string> = {
  'Vĩ mô': 'border-amber-500/30 bg-amber-500/10 text-amber-300',
  'Công nghệ & AI': 'border-cyan-500/30 bg-cyan-500/10 text-cyan-300',
  'Thị trường vốn': 'border-emerald-500/30 bg-emerald-500/10 text-emerald-300',
};

export function MarketNewsTicker() {
  const [items, setItems] = useState<MarketNewsItem[]>(FALLBACK_MARKET_NEWS);
  const [isLive, setIsLive] = useState(false);
  const [fallbackReason, setFallbackReason] = useState<string | null>(null);
  const [activeIndex, setActiveIndex] = useState(0);
  const [showDigest, setShowDigest] = useState(false);

  useEffect(() => {
    let mounted = true;
    void fetchMarketNews().then((res) => {
      if (!mounted) return;
      setItems(res.items);
      setIsLive(res.isLive);
      setFallbackReason(res.fallbackReason ?? null);
      setActiveIndex(0);
    });
    return () => {
      mounted = false;
    };
  }, []);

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

  const current = items[activeIndex] ?? items[0];

  return (
    <>
      <div className="border-b border-slate-800/80 bg-slate-950/90 px-4 py-2 sm:px-6">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-3 text-xs">
          <div className="flex min-w-0 items-center gap-2.5">
            <span className="inline-flex shrink-0 items-center gap-1.5 rounded border border-emerald-500/30 bg-emerald-500/10 px-2 py-0.5 font-mono text-[10px] font-semibold uppercase tracking-wider text-emerald-300">
              <Newspaper className="h-3 w-3" aria-hidden="true" />
              {isLive ? 'VN Market Live' : 'VN Market Wire'}
            </span>
            {current && (
              <button
                type="button"
                onClick={() => setShowDigest(true)}
                className="flex min-w-0 items-center gap-2 truncate text-left text-slate-200 transition-colors hover:text-emerald-300"
              >
                <span
                  className={`shrink-0 rounded border px-1.5 py-0.5 text-[10px] font-medium ${TAG_CLASS[current.tag]}`}
                >
                  {current.tag}
                </span>
                <span className="truncate font-medium">{current.title}</span>
                <span className="hidden shrink-0 text-[11px] text-slate-500 sm:inline">
                  — {current.source}
                </span>
              </button>
            )}
          </div>

          <button
            type="button"
            onClick={() => setShowDigest(true)}
            className="shrink-0 rounded border border-slate-700 bg-slate-900 px-2.5 py-1 text-[11px] font-medium text-slate-300 transition-colors hover:border-slate-600 hover:text-zinc-100"
          >
            Xem bảng tin ({items.length})
          </button>
        </div>
      </div>

      {showDigest && (
        <div
          className="fixed inset-0 z-[60] flex items-center justify-center overflow-y-auto bg-slate-950/85 p-4 backdrop-blur-xs"
          role="dialog"
          aria-modal="true"
          aria-labelledby="news-digest-title"
        >
          <div className="my-auto w-full max-w-2xl rounded-xl border border-slate-700/80 bg-slate-900 p-5 sm:p-6">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2
                  id="news-digest-title"
                  className="text-base font-semibold text-zinc-50"
                >
                  Bảng tin Kinh tế - Tài chính Việt Nam
                </h2>
                <p className="text-xs text-slate-400">
                  Tổng hợp từ VnExpress, VnEconomy, CafeF ·{' '}
                  {isLive
                    ? 'Dữ liệu trực tiếp'
                    : `Bản tin mẫu${fallbackReason ? ` (${fallbackReason})` : ''}`}
                </p>
              </div>
              <button
                type="button"
                onClick={() => setShowDigest(false)}
                aria-label="Đóng bảng tin"
                className="rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-slate-800 hover:text-zinc-100"
              >
                <X className="h-4 w-4" aria-hidden="true" />
              </button>
            </div>

            <div className="mt-4 max-h-[65dvh] space-y-3 overflow-y-auto pr-1">
              {items.map((item) => (
                <article
                  key={item.id}
                  className="rounded-lg border border-slate-800 bg-slate-950/90 p-3.5"
                >
                  <div className="flex flex-wrap items-center justify-between gap-2">
                    <span
                      className={`rounded border px-2 py-0.5 text-[10px] font-medium ${TAG_CLASS[item.tag]}`}
                    >
                      {item.tag}
                    </span>
                    <span className="text-[11px] text-slate-500">
                      {item.source}
                    </span>
                  </div>
                  <h3 className="mt-2 text-sm font-semibold text-zinc-100">
                    {item.title}
                  </h3>
                  <p className="mt-1 text-xs leading-relaxed text-slate-400">
                    {item.summary}
                  </p>
                  {!item.isFallback && item.link ? (
                    <a
                      href={item.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="mt-2.5 inline-flex items-center gap-1 text-xs font-medium text-emerald-400 hover:text-emerald-300"
                    >
                      <span>Đọc bài gốc</span>
                      <ExternalLink className="h-3 w-3" aria-hidden="true" />
                    </a>
                  ) : (
                    <span className="mt-2.5 inline-block text-[11px] text-slate-500">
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
