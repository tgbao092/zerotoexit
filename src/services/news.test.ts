import { afterEach, describe, expect, it, vi } from 'vitest';
import {
  classifyNewsTag,
  FALLBACK_MARKET_NEWS,
  fetchMarketNews,
  isDetailedArticleUrl,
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

  it('validates detailed article URLs and rejects homepage-only URLs', () => {
    expect(isDetailedArticleUrl('https://vnexpress.net/')).toBe(false);
    expect(isDetailedArticleUrl('https://cafef.vn')).toBe(false);
    expect(isDetailedArticleUrl('javascript:alert(1)')).toBe(false);
    expect(
      isDetailedArticleUrl('https://vnexpress.net/startup-ai-goi-von-12345.html'),
    ).toBe(true);
  });

  it('parses CDATA <link>, falls back to <guid>, and drops homepage-only items', () => {
    const sampleXml = `
      <rss><channel>
        <item>
          <title><![CDATA[Doanh nghiệp AI bứt phá doanh thu]]></title>
          <description><![CDATA[<p>Các công ty phần mềm <b>tăng tốc</b> mạnh.</p>]]></description>
          <link><![CDATA[
            https://vnexpress.net/doanh-nghiep-ai-but-pha-4800123.html
          ]]></link>
          <pubDate>Thu, 10 Dec 2026 08:00:00 GMT</pubDate>
        </item>
        <item>
          <title>Thị trường vốn đón dòng tiền mới</title>
          <description>Thanh khoản cải thiện rõ rệt.</description>
          <link></link>
          <guid isPermaLink="true">https://cafef.vn/thi-truong-von-20261210.chn</guid>
          <pubDate>Thu, 10 Dec 2026 07:30:00 GMT</pubDate>
        </item>
        <item>
          <title>Trang chủ báo không hợp lệ</title>
          <description>Link trang chủ phải bị loại bỏ.</description>
          <link>https://vnexpress.net/</link>
        </item>
      </channel></rss>
    `;
    const items = parseRssXml(sampleXml, 'VnExpress');
    expect(items).toHaveLength(2);
    expect(items[0]).toMatchObject({
      title: 'Doanh nghiệp AI bứt phá doanh thu',
      summary: 'Các công ty phần mềm tăng tốc mạnh.',
      link: 'https://vnexpress.net/doanh-nghiep-ai-but-pha-4800123.html',
      source: 'VnExpress',
      tag: 'Công nghệ & AI',
      isFallback: false,
    });
    expect(items[1].link).toBe('https://cafef.vn/thi-truong-von-20261210.chn');
  });

  it('falls back to sample news with isFallback: true and empty link when offline', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn().mockRejectedValueOnce(new Error('No serverless runtime locally')),
    );
    const res = await fetchMarketNews();
    expect(res.isLive).toBe(false);
    expect(res.items).toEqual(FALLBACK_MARKET_NEWS);
    for (const item of res.items) {
      expect(item.isFallback).toBe(true);
      expect(item.link).toBe('');
    }
  });
});
