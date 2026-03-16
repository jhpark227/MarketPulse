
import { RssNewsItem } from "../types";

export interface ArticleEnrichment {
  title: string;
  summary: string;
  investmentPoints: string[];
}

export const enrichSingleArticle = async (
  article: RssNewsItem
): Promise<ArticleEnrichment | null> => {
  try {
    const response = await fetch('/api/enrich', {
      method: 'POST',
      headers: { 'Content-Type': 'application/json' },
      body: JSON.stringify({
        articles: [{ title: article.title, source: article.source }],
      }),
    });

    if (!response.ok) {
      throw new Error(`Enrichment API error: ${response.status}`);
    }

    const data = await response.json();
    return data.enrichments?.[0] ?? null;
  } catch (error) {
    console.error("Enrichment Error:", error);
    return null;
  }
};
