type NewsTag = 'Vĩ mô' | 'Công nghệ & AI' | 'Thị trường vốn';

interface MarketNewsItem {
  id: string;
  title: string;
  summary: string;
  link: string;
  source: string;
  publishedAt: string;
  tag: NewsTag;
  isFallback: boolean;
}

const RSS_SOURCES = [
  { source: 'VnExpress', url: 'https://vnexpress.net/rss/kinh-doanh.rss' },
  { source: 'VnEconomy', url: 'https://vneconomy.vn/tin-moi.rss' },
  { source: 'CafeF', url: 'https://cafef.vn/thi-truong-chung-khoan.rss' },
] as const;

const BROWSER_HEADERS = {
  'User-Agent':
    'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36',
  Accept:
    'application/rss+xml, application/xml, text/xml;q=0.9, */*;q=0.8',
  'Accept-Language': 'vi-VN,vi;q=0.9,en-US;q=0.8,en;q=0.7',
};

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

function isDetailedArticleUrl(rawUrl: string): boolean {
  const trimmed = rawUrl.trim();
  if (!trimmed) return false;
  try {
    const parsed = new URL(trimmed);
    if (parsed.protocol !== 'http:' && parsed.protocol !== 'https:') {
      return false;
    }
    return parsed.pathname.replace(/\/+$/, '').length > 0;
  } catch {
    return false;
  }
}

function extractArticleLink(rawItem: string): string {
  const linkCandidate = extractRawTag(rawItem, 'link');
  if (isDetailedArticleUrl(linkCandidate)) {
    return linkCandidate;
  }

  const guidMatch = rawItem.match(/<guid(?:\s+[^>]*)?>([\s\S]*?)<\/guid>/i);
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

function classifyNewsTag(title: string, summary: string): NewsTag {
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

function parseRssXml(xml: string, source: string): MarketNewsItem[] {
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

const SERVER_CACHE_TTL_MS = 15 * 60 * 1000;
let cachedItems: MarketNewsItem[] | null = null;
let cachedAt = 0;

export async function GET(request?: Request): Promise<Response> {
  let forceRefresh = false;
  if (request?.url) {
    try {
      const parsed = new URL(request.url, 'https://localhost');
      forceRefresh = parsed.searchParams.get('refresh') === '1';
    } catch {
      forceRefresh = false;
    }
  }

  const now = Date.now();
  const isCacheFresh =
    !forceRefresh &&
    cachedItems !== null &&
    cachedItems.length > 0 &&
    now - cachedAt <= SERVER_CACHE_TTL_MS;

  if (isCacheFresh && cachedItems) {
    return new Response(
      JSON.stringify({
        items: cachedItems,
        fetchedAt: new Date(cachedAt).toISOString(),
      }),
      {
        status: 200,
        headers: {
          'Content-Type': 'application/json; charset=utf-8',
          'Cache-Control': 's-maxage=900, stale-while-revalidate=300',
        },
      },
    );
  }

  const settled = await Promise.allSettled(
    RSS_SOURCES.map(async ({ source, url }) => {
      const res = await fetch(url, {
        signal: AbortSignal.timeout(8000),
        headers: BROWSER_HEADERS,
      });
      if (!res.ok) {
        throw new Error(`${source}: HTTP ${res.status}`);
      }
      const xml = await res.text();
      return parseRssXml(xml, source).slice(0, 6);
    }),
  );

  const seenUrls = new Set<string>();
  const collected: MarketNewsItem[] = [];
  const sourceErrors: string[] = [];

  for (const result of settled) {
    if (result.status === 'fulfilled') {
      for (const item of result.value) {
        if (seenUrls.has(item.link)) continue;
        seenUrls.add(item.link);
        collected.push(item);
      }
    } else {
      sourceErrors.push(
        result.reason instanceof Error
          ? result.reason.message
          : 'RSS fetch failed',
      );
    }
  }

  collected.sort((a, b) => {
    const timeA = Date.parse(a.publishedAt) || 0;
    const timeB = Date.parse(b.publishedAt) || 0;
    return timeB - timeA;
  });

  const finalItems = collected.slice(0, 15);
  if (finalItems.length > 0) {
    cachedItems = finalItems;
    cachedAt = now;
  }

  return new Response(
    JSON.stringify({
      items: finalItems,
      fetchedAt: new Date(now).toISOString(),
      sourceErrors: sourceErrors.length > 0 ? sourceErrors : undefined,
    }),
    {
      status: 200,
      headers: {
        'Content-Type': 'application/json; charset=utf-8',
        'Cache-Control': forceRefresh
          ? 'no-store'
          : 's-maxage=900, stale-while-revalidate=300',
      },
    },
  );
}
