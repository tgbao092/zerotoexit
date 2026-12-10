import { computeMarketSentiment } from '../engine/simulation';
import type { MarketSentimentId } from '../engine/types';
import {
  classifyNewsTag,
  isDetailedArticleUrl,
  parseRssXml,
  type MarketNewsItem,
  type NewsTag,
} from './rssFetcher';

export {
  classifyNewsTag,
  computeMarketSentiment,
  isDetailedArticleUrl,
  parseRssXml,
  type MarketNewsItem,
  type NewsTag,
};

export const FALLBACK_MARKET_NEWS: MarketNewsItem[] = [
  {
    id: 'fallback-1',
    title: 'Dòng vốn đầu tư mạo hiểm vào AI & SaaS Đông Nam Á phục hồi tích cực',
    summary:
      'Các quỹ đầu tư tập trung vào những startup có doanh thu định kỳ bền vững và kỷ luật đốt tiền rõ ràng.',
    link: '',
    source: 'VnExpress (Bản tin mẫu)',
    publishedAt: '2026-12-10T08:00:00Z',
    tag: 'Công nghệ & AI',
    isFallback: true,
  },
  {
    id: 'fallback-2',
    title: 'Lãi suất điều hành ổn định tạo dư địa mở rộng tín dụng doanh nghiệp',
    summary:
      'Chính sách tiền tệ linh hoạt hỗ trợ thanh khoản thị trường vốn và thúc đẩy hoạt động M&A nội địa.',
    link: '',
    source: 'VnEconomy (Bản tin mẫu)',
    publishedAt: '2026-12-10T07:30:00Z',
    tag: 'Vĩ mô',
    isFallback: true,
  },
  {
    id: 'fallback-3',
    title: 'Thị trường chứng khoán đón sóng niêm yết mới từ nhóm công nghệ tài chính',
    summary:
      'Nhà đầu tư tổ chức ưu tiên các doanh nghiệp đạt chuẩn lợi nhuận ròng dương trước thềm IPO.',
    link: '',
    source: 'CafeF (Bản tin mẫu)',
    publishedAt: '2026-12-10T07:00:00Z',
    tag: 'Thị trường vốn',
    isFallback: true,
  },
];

export interface MarketNewsResult {
  items: MarketNewsItem[];
  isLive: boolean;
  sentiment: MarketSentimentId;
  fetchedAt?: string;
  fallbackReason?: string;
}

export async function fetchMarketNews(
  forceRefresh = false,
): Promise<MarketNewsResult> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 10_000);
  const endpoint = forceRefresh
    ? `/api/news?refresh=1&t=${Date.now()}`
    : '/api/news';

  try {
    const res = await fetch(endpoint, { signal: controller.signal });
    if (!res.ok) {
      const reason = `HTTP ${res.status} từ /api/news`;
      console.warn('[MarketNews] Fallback:', reason);
      return {
        items: FALLBACK_MARKET_NEWS,
        isLive: false,
        sentiment: computeMarketSentiment(FALLBACK_MARKET_NEWS),
        fallbackReason: reason,
      };
    }

    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      const reason = `Content-Type không phải JSON (${contentType || 'trống'})`;
      console.warn('[MarketNews] Fallback:', reason);
      return {
        items: FALLBACK_MARKET_NEWS,
        isLive: false,
        sentiment: computeMarketSentiment(FALLBACK_MARKET_NEWS),
        fallbackReason: reason,
      };
    }

    const json = (await res.json()) as {
      items?: MarketNewsItem[];
      fetchedAt?: string;
      sourceErrors?: string[];
    };
    const validItems = Array.isArray(json.items)
      ? json.items.filter(
          (item) => !item.isFallback && isDetailedArticleUrl(item.link),
        )
      : [];

    if (validItems.length === 0) {
      const detail = json.sourceErrors?.join('; ') || '0 bài viết hợp lệ';
      const reason = `Không lấy được bài báo RSS (${detail})`;
      console.warn('[MarketNews] Fallback:', reason);
      return {
        items: FALLBACK_MARKET_NEWS,
        isLive: false,
        sentiment: computeMarketSentiment(FALLBACK_MARKET_NEWS),
        fallbackReason: reason,
      };
    }

    return {
      items: validItems,
      isLive: true,
      sentiment: computeMarketSentiment(validItems),
      fetchedAt: json.fetchedAt ?? new Date().toISOString(),
    };
  } catch (err) {
    const reason =
      err instanceof Error ? err.message : 'Lỗi kết nối tới /api/news';
    console.warn('[MarketNews] Fallback:', reason);
    return {
      items: FALLBACK_MARKET_NEWS,
      isLive: false,
      sentiment: computeMarketSentiment(FALLBACK_MARKET_NEWS),
      fallbackReason: reason,
    };
  } finally {
    clearTimeout(timer);
  }
}
