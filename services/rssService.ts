import { NewsInsight, RssNewsItem, SortOrder } from "../types";

const TRUSTED_SOURCES = ['Reuters', 'CNBC', 'Yahoo Finance'];

const isTrustedSource = (source: string): boolean => {
  const lower = source.toLowerCase();
  return TRUSTED_SOURCES.some(trusted => lower.includes(trusted.toLowerCase()));
};

export const fetchGoogleNews = async (
  query: string,
  count: number = 5,
  sortOrder: SortOrder = 'hot'
): Promise<NewsInsight> => {
  const encodedQuery = encodeURIComponent(query);
  const url = `/api/news/search?q=${encodedQuery}&hl=en-US&gl=US&ceid=US:en`;

  try {
    const response = await fetch(url);
    if (!response.ok) {
      throw new Error(`HTTP error! status: ${response.status}`);
    }

    const xmlText = await response.text();
    const parser = new DOMParser();
    const xmlDoc = parser.parseFromString(xmlText, "text/xml");

    const parseError = xmlDoc.querySelector("parsererror");
    if (parseError) {
      throw new Error("Failed to parse RSS feed");
    }

    const items = xmlDoc.querySelectorAll("item");
    const allItems: RssNewsItem[] = [];

    for (let i = 0; i < items.length; i++) {
      const item = items[i];
      const title = item.querySelector("title")?.textContent || "";
      const link = item.querySelector("link")?.textContent || "";
      const pubDate = item.querySelector("pubDate")?.textContent || "";
      const sourceEl = item.querySelector("source");
      const source = sourceEl?.textContent || "";

      allItems.push({ title, link, pubDate, source });
    }

    if (allItems.length === 0) {
      throw new Error("No news items found for this query");
    }

    // Sort by date only if sortOrder is 'newest', otherwise keep Google's relevance order
    if (sortOrder === 'newest') {
      allItems.sort((a, b) => {
        const dateA = new Date(a.pubDate).getTime();
        const dateB = new Date(b.pubDate).getTime();
        return dateB - dateA;
      });
    }

    // Filter to trusted sources only; fallback to all if none match
    const trustedItems = allItems.filter(item => isTrustedSource(item.source));
    const filteredItems = trustedItems.length > 0 ? trustedItems : allItems;
    const usedTrustedFilter = trustedItems.length > 0;

    const newsItems = filteredItems.slice(0, count);

    const content = usedTrustedFilter
      ? `Found ${newsItems.length} articles from trusted sources for "${query}"`
      : `Found ${newsItems.length} recent news articles for "${query}"`;

    return {
      content,
      sources: newsItems.map((item) => ({
        title: item.title,
        uri: item.link,
      })),
      items: newsItems,
    };
  } catch (error) {
    console.error("RSS Fetch Error:", error);
    throw new Error(
      error instanceof Error
        ? error.message
        : "Failed to fetch news. Please try again."
    );
  }
};
