export type NewsTag = 'Vĩ mô' | 'Công nghệ & AI' | 'Thị trường vốn';

export interface MarketNewsItem {
  id: string;
  title: string;
  summary: string;
  link: string;
  source: string;
  publishedAt: string;
  tag: NewsTag;
}

export const FALLBACK_MARKET_NEWS: MarketNewsItem[] = [
  {
    id: 'fallback-1',
    title: 'Dòng vốn đầu tư mạo hiểm vào AI & SaaS Đông Nam Á phục hồi tích cực',
    summary:
      'Các quỹ đầu tư tập trung vào những startup có doanh thu định kỳ bền vững và kỷ luật đốt tiền rõ ràng.',
    link: 'https://vnexpress.net/kinh-doanh',
    source: 'VnExpress (Mẫu)',
    publishedAt: '2026-12-10T08:00:00Z',
    tag: 'Công nghệ & AI',
  },
  {
    id: 'fallback-2',
    title: 'Lãi suất điều hành ổn định tạo dư địa mở rộng tín dụng doanh nghiệp',
    summary:
      'Chính sách tiền tệ linh hoạt hỗ trợ thanh khoản thị trường vốn và thúc đẩy hoạt động M&A nội địa.',
    link: 'https://vneconomy.vn/tai-chinh.htm',
    source: 'VnEconomy (Mẫu)',
    publishedAt: '2026-12-10T07:30:00Z',
    tag: 'Vĩ mô',
  },
  {
    id: 'fallback-3',
    title: 'Thị trường chứng khoán đón sóng niêm yết mới từ nhóm công nghệ tài chính',
    summary:
      'Nhà đầu tư tổ chức ưu tiên các doanh nghiệp đạt chuẩn lợi nhuận ròng dương trước thềm IPO.',
    link: 'https://cafef.vn/thi-truong-chung-khoan.chn',
    source: 'CafeF (Mẫu)',
    publishedAt: '2026-12-10T07:00:00Z',
    tag: 'Thị trường vốn',
  },
];

function decodeXmlEntities(text: string): string {
  return text
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .replace(/&lt;/g, '<')
    .replace(/&gt;/g, '>')
    .replace(/&quot;/g, '"')
    .replace(/&#39;/g, "'")
    .replace(/<[^>]+>/g, ' ')
    .replace(/\s+/g, ' ')
    .trim();
}

function extractTag(block: string, tagName: string): string {
  const match = block.match(
    new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i'),
  );
  return match ? decodeXmlEntities(match[1]) : '';
}

export function classifyNewsTag(title: string, summary: string): NewsTag {
  const text = `${title} ${summary}`.toLowerCase();
  if (
    /(ai|trí tuệ nhân tạo|công nghệ|startup|chuyển đổi số|fintech|phần mềm|chip|bán dẫn)/.test(
      text,
    )
  ) {
    return 'Công nghệ & AI';
  }
  if (
    /(chứng khoán|ipo|vn-index|cổ phiếu|trái phiếu|quỹ đầu tư|gọi vốn|m&a|ngân hàng)/.test(
      text,
    )
  ) {
    return 'Thị trường vốn';
  }
  return 'Vĩ mô';
}

export function parseRssXml(xml: string, source: string): MarketNewsItem[] {
  const items: MarketNewsItem[] = [];
  const itemMatches = xml.match(/<item[\s\S]*?<\/item>/gi) ?? [];

  for (const rawItem of itemMatches) {
    const title = extractTag(rawItem, 'title');
    const rawDesc = extractTag(rawItem, 'description');
    const link = extractTag(rawItem, 'link');
    const pubDate = extractTag(rawItem, 'pubDate');
    if (!title || !link || !/^https?:\/\//i.test(link)) continue;

    const summary =
      rawDesc.length > 180 ? `${rawDesc.slice(0, 177).trim()}...` : rawDesc;

    items.push({
      id: `${source}-${link}`,
      title,
      summary: summary || title,
      link,
      source,
      publishedAt: pubDate || new Date().toISOString(),
      tag: classifyNewsTag(title, summary),
    });
  }

  return items;
}

export async function fetchMarketNews(): Promise<{
  items: MarketNewsItem[];
  isLive: boolean;
}> {
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), 3500);

  try {
    const res = await fetch('/api/news', { signal: controller.signal });
    if (!res.ok) {
      return { items: FALLBACK_MARKET_NEWS, isLive: false };
    }
    const contentType = res.headers.get('content-type') ?? '';
    if (!contentType.includes('application/json')) {
      return { items: FALLBACK_MARKET_NEWS, isLive: false };
    }
    const json = (await res.json()) as { items?: MarketNewsItem[] };
    if (!Array.isArray(json.items) || json.items.length === 0) {
      return { items: FALLBACK_MARKET_NEWS, isLive: false };
    }
    return { items: json.items, isLive: true };
  } catch {
    return { items: FALLBACK_MARKET_NEWS, isLive: false };
  } finally {
    clearTimeout(timer);
  }
}
