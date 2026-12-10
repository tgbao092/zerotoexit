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

const RSS_SOURCES = [
  { source: 'VnExpress', url: 'https://vnexpress.net/rss/kinh-doanh.rss' },
  { source: 'VnEconomy', url: 'https://vneconomy.vn/tai-chinh.rss' },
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

function extractTag(block: string, tagName: string): string {
  const match = block.match(
    new RegExp(`<${tagName}[^>]*>([\\s\\S]*?)<\\/${tagName}>`, 'i'),
  );
  return match ? decodeXmlEntities(match[1]) : '';
}

function classifyTag(title: string, summary: string): NewsTag {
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

function parseRss(xml: string, source: string): MarketNewsItem[] {
  const items: MarketNewsItem[] = [];
  const itemMatches = xml.match(/<item[\s\S]*?<\/item>/gi) ?? [];

  for (const rawItem of itemMatches.slice(0, 5)) {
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
      tag: classifyTag(title, summary),
    });
  }

  return items;
}

export async function GET(): Promise<Response> {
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
        return parseRss(xml, source);
      } finally {
        clearTimeout(timer);
      }
    }),
  );

  const items: MarketNewsItem[] = [];
  for (const result of settled) {
    if (result.status === 'fulfilled') {
      items.push(...result.value);
    }
  }

  return new Response(
    JSON.stringify({
      items: items.slice(0, 12),
      fetchedAt: new Date().toISOString(),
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
