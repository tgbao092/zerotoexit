export type NewsTag = 'Vĩ mô' | 'Công nghệ & AI' | 'Thị trường vốn';

export interface MarketNewsItem {
  id: string;
  title: string;
  summary: string;
  link: string;
  source: string;
  publishedAt: string;
  tag: NewsTag;
  isFallback?: boolean;
}

export const RSS_SOURCES = [
  { source: 'VnExpress', url: 'https://vnexpress.net/rss/kinh-doanh.rss' },
  { source: 'VnEconomy', url: 'https://vneconomy.vn/tin-moi.rss' },
  { source: 'CafeF', url: 'https://cafef.vn/thi-truong-chung-khoan.rss' },
] as const;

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

function extractRawTag(block: string, tagName: string): string {
  const match = block.match(
    new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i'),
  );
  if (!match) return '';
  return match[1]
    .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
    .replace(/&amp;/g, '&')
    .trim();
}

function extractTag(block: string, tagName: string): string {
  const match = block.match(
    new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i'),
  );
  return match ? decodeXmlEntities(match[1]) : '';
}

export function isDetailedArticleUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    const cleanPath = parsed.pathname.replace(/\/+$/, '');
    return cleanPath.length > 0;
  } catch {
    return false;
  }
}

function extractArticleLink(rawItem: string): string {
  const linkCandidate = extractRawTag(rawItem, 'link');
  if (isDetailedArticleUrl(linkCandidate)) {
    return linkCandidate;
  }

  const guidMatch = rawItem.match(
    /<guid(?:\s+[^>]*)?>([\s\S]*?)<\/guid>/i,
  );
  if (guidMatch) {
    const guidCandidate = guidMatch[1]
      .replace(/<!\[CDATA\[([\s\S]*?)\]\]>/g, '$1')
      .replace(/&amp;/g, '&')
      .trim();
    if (isDetailedArticleUrl(guidCandidate)) {
      return guidCandidate;
    }
  }

  return '';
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
    const link = extractArticleLink(rawItem);
    const pubDate = extractTag(rawItem, 'pubDate');
    if (!title || !link) continue;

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
      isFallback: false,
    });
  }

  return items;
}

export async function fetchLiveVietnamNews(
  maxItems = 15,
): Promise<MarketNewsItem[]> {
  const settled = await Promise.allSettled(
    RSS_SOURCES.map(async ({ source, url }) => {
      const controller = new AbortController();
      const timer = setTimeout(() => controller.abort(), 5000);
      try {
        const res = await fetch(url, {
          signal: controller.signal,
          headers: { 'User-Agent': 'ZeroToExit-NewsBot/1.0' },
        });
        if (!res.ok) return [];
        const xml = await res.text();
        return parseRssXml(xml, source).slice(0, 6);
      } finally {
        clearTimeout(timer);
      }
    }),
  );

  const seenUrls = new Set<string>();
  const collected: MarketNewsItem[] = [];

  for (const result of settled) {
    if (result.status !== 'fulfilled') continue;
    for (const item of result.value) {
      if (seenUrls.has(item.link)) continue;
      seenUrls.add(item.link);
      collected.push(item);
    }
  }

  collected.sort((a, b) => {
    const timeA = Date.parse(a.publishedAt) || 0;
    const timeB = Date.parse(b.publishedAt) || 0;
    return timeB - timeA;
  });

  return collected.slice(0, maxItems);
}
