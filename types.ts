export interface GroundingSource {
  title: string;
  uri: string;
}

export interface RssNewsItem {
  title: string;
  link: string;
  pubDate: string;
  source: string;
  summary?: string;
  investmentPoints?: string[];
}

export interface NewsInsight {
  content: string;
  sources: GroundingSource[];
  items?: RssNewsItem[];
}

export type SortOrder = 'hot' | 'newest';

export interface BookmarkedArticle extends RssNewsItem {
  id: string;
  bookmarkedAt: string;
}

export interface ReportArticle {
  id: number;
  report_id: number;
  title: string;
  link: string;
  pub_date: string;
  source: string;
  summary: string | null;
  investment_points: string[];
}

export interface DailyReport {
  id: number;
  type: 'pre-market' | 'post-market';
  generated_at: string;
  market_summary: string;
  created_at: string;
  articles: ReportArticle[];
}

export interface ReportListItem {
  id: number;
  type: 'pre-market' | 'post-market';
  generated_at: string;
  market_summary: string;
  article_count: number;
}
