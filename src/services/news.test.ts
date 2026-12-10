import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  classifyNewsTag,
  FALLBACK_MARKET_NEWS,
  fetchMarketNews,
  parseRssXml,
} from './news';

describe('Vietnamese Market News service', () => {
  afterEach(() => {
    vi.unstubAllGlobals();
  });

  it('classifies news headlines into Vĩ mô, Công nghệ & AI, and Thị trường vốn', () => {
    expect(classifyNewsTag('Startup AI gọi vốn thành công', '')).toBe(
      'Công nghệ & AI',
    );
    expect(classifyNewsTag('VN-Index bứt phá nhóm cổ phiếu chứng khoán', '')).toBe(
      'Thị trường vốn',
    );
    expect(classifyNewsTag('GDP quý 4 tăng trưởng tích cực', '')).toBe('Vĩ mô');
  });

  it('parses RSS XML items and strips HTML tags/CDATA cleanly', () => {
    const sampleXml = `
      <rss><channel>
        <item>
          <title><![CDATA[Doanh nghiệp AI bứt phá doanh thu]]></title>
          <description><![CDATA[<p>Các công ty phần mềm <b>tăng tốc</b> mạnh.</p>]]></description>
          <link>https://example.com/news-1</link>
          <pubDate>Thu, 10 Dec 2026 08:00:00 GMT</pubDate>
        </item>
      </channel></rss>
    `;
    const items = parseRssXml(sampleXml, 'VnExpress');
    expect(items).toHaveLength(1);
    expect(items[0]).toMatchObject({
      title: 'Doanh nghiệp AI bứt phá doanh thu',
      summary: 'Các công ty phần mềm tăng tốc mạnh.',
      link: 'https://example.com/news-1',
      source: 'VnExpress',
      tag: 'Công nghệ & AI',
    });
  });

  it('falls back to sample Vietnamese market news when /api/news is unavailable', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValueOnce(new Error('No serverless runtime locally')),
    );
    const res = await fetchMarketNews();
    expect(res.isLive).toBe(false);
    expect(res.items).toEqual(FALLBACK_MARKET_NEWS);
  });
});
