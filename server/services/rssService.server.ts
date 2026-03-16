import { XMLParser } from 'fast-xml-parser';

const TRUSTED_SOURCES = ['Reuters', 'CNBC', 'Yahoo Finance', 'Bloomberg', 'MarketWatch', 'Wall Street Journal'];

interface RssArticle {
  title: string;
  link: string;
  pubDate: string;
  source: string;
}

export async function fetchRssArticles(query: string, count: number = 10): Promise<RssArticle[]> {
  const url = `https://news.google.com/rss/search?q=${encodeURIComponent(query)}&hl=en-US&gl=US&ceid=US:en`;

  const response = await fetch(url);
  if (!response.ok) throw new Error(`RSS fetch failed: ${response.status}`);

  const xmlText = await response.text();
  const parser = new XMLParser({
    ignoreAttributes: false,
    attributeNamePrefix: '@_',
  });
  const result = parser.parse(xmlText);

  const items = result?.rss?.channel?.item;
  if (!items) return [];

  const itemArray = Array.isArray(items) ? items : [items];

  const allItems: RssArticle[] = itemArray.map((item: any) => ({
    title: item.title || '',
    link: item.link || '',
    pubDate: item.pubDate || '',
    source: item.source?.['#text'] || item.source || '',
  }));

  // Filter to trusted sources; fallback to all if none match
  const trusted = allItems.filter(i =>
    TRUSTED_SOURCES.some(s => i.source.toLowerCase().includes(s.toLowerCase()))
  );
  const filtered = trusted.length > 0 ? trusted : allItems;

  return filtered.slice(0, count);
}
