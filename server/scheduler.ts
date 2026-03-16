import cron from 'node-cron';
import { fetchRssArticles } from './services/rssService.server';
import { enrichArticlesServer, generateMarketSummary, selectTopArticles } from './services/geminiService.server';
import { fetchMarketData, formatMarketDataForPrompt } from './services/marketDataService';
import { saveReport, cleanupOldReports, getDB } from './db';

const SEARCH_QUERIES = [
  'US stock market today',
  'S&P 500 NASDAQ',
  'Federal Reserve economy',
  'earnings report quarterly',
  'Wall Street trading',
];

// US market holidays 2026 (update annually)
const US_MARKET_HOLIDAYS_2026 = [
  '2026-01-01', '2026-01-19', '2026-02-16',
  '2026-04-03', '2026-05-25', '2026-07-03',
  '2026-09-07', '2026-11-26', '2026-12-25',
];

function isMarketHoliday(): boolean {
  const etDate = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });
  return US_MARKET_HOLIDAYS_2026.includes(etDate);
}

async function runAutoReport(type: 'pre-market' | 'post-market', articleCount: number = 10) {
  if (isMarketHoliday()) {
    console.log(`[Scheduler] Skipping ${type} report — US market holiday`);
    return;
  }

  console.log(`[Scheduler] Generating ${type} report...`);

  try {
    // Step 1: Fetch RSS articles from multiple queries
    const allArticles: Array<{ title: string; link: string; pubDate: string; source: string }> = [];
    for (const query of SEARCH_QUERIES) {
      try {
        const articles = await fetchRssArticles(query, 5);
        allArticles.push(...articles);
      } catch (err) {
        console.warn(`[Scheduler] Failed to fetch RSS for "${query}":`, err);
      }
    }

    if (allArticles.length === 0) {
      console.error('[Scheduler] No articles fetched from any query');
      return;
    }

    // Step 2: Count cross-query appearances, then deduplicate by link
    const linkCount = new Map<string, number>();
    for (const a of allArticles) {
      linkCount.set(a.link, (linkCount.get(a.link) || 0) + 1);
    }
    const seen = new Set<string>();
    const unique = allArticles.filter(a => {
      if (seen.has(a.link)) return false;
      seen.add(a.link);
      return true;
    });

    // Step 3: Filter to open-access trusted sources, sort by cross-query score then recency
    const TRUSTED_SOURCES = ['Reuters', 'CNBC', 'Yahoo Finance', 'MarketWatch'];
    const isTrusted = (source: string) =>
      TRUSTED_SOURCES.some(s => source.toLowerCase().includes(s.toLowerCase()));

    const trusted = unique.filter(a => isTrusted(a.source));
    const pool = trusted.length >= articleCount ? trusted : unique;

    const scored = pool.map(a => ({
      ...a,
      score: linkCount.get(a.link) || 1,
    }));
    scored.sort((a, b) => {
      if (b.score !== a.score) return b.score - a.score;
      return (new Date(b.pubDate).getTime() || 0) - (new Date(a.pubDate).getTime() || 0);
    });

    // Step 4: Use Gemini to select the most market-relevant articles from top candidates
    const candidatePool = scored.slice(0, Math.min(scored.length, articleCount * 2));
    const selectedIndices = await selectTopArticles(
      candidatePool.map(a => ({ title: a.title, source: a.source, score: a.score })),
      articleCount
    );
    const topArticles = selectedIndices.map(i => candidatePool[i]);

    // Step 5: Enrich with Gemini
    const enrichments = await enrichArticlesServer(
      topArticles.map(a => ({ title: a.title, source: a.source }))
    );

    const enrichedArticles = topArticles.map((a, i) => ({
      ...a,
      summary: enrichments[i]?.summary || null,
      investmentPoints: enrichments[i]?.investmentPoints || [],
    }));

    // Step 6: Fetch real market data (post-market only) and generate summary
    let marketDataSection: string | undefined;
    if (type === 'post-market') {
      const marketData = await fetchMarketData();
      if (marketData) {
        marketDataSection = formatMarketDataForPrompt(marketData);
        console.log('[Scheduler] Market data fetched:', marketData.indices.map(i => i.name).join(', '));
      } else {
        console.warn('[Scheduler] Failed to fetch market data, Gemini will proceed without index data');
      }
    }

    const marketSummary = await generateMarketSummary(enrichedArticles, type, marketDataSection);

    // Don't save if market summary failed
    if (!marketSummary || marketSummary === '시장 요약을 생성할 수 없습니다.') {
      console.error(`[Scheduler] ${type} report aborted — market summary generation failed`);
      return;
    }

    // Step 7: Save to database
    const reportId = saveReport({
      type,
      generatedAt: new Date().toISOString(),
      marketSummary,
      articles: enrichedArticles,
    });

    console.log(`[Scheduler] ${type} report saved (id: ${reportId})`);
  } catch (error) {
    console.error(`[Scheduler] Failed to generate ${type} report:`, error);
  }
}

function checkMissedReports() {
  try {
    const db = getDB();
    const today = new Date().toLocaleDateString('en-CA', { timeZone: 'America/New_York' });

    // Check if today's reports exist
    const todayReports = db.prepare(
      "SELECT type FROM reports WHERE date(generated_at) = ?"
    ).all(today) as any[];

    const existingTypes = new Set(todayReports.map((r: any) => r.type));

    // Determine current ET hour
    const etHour = parseInt(
      new Date().toLocaleString('en-US', { timeZone: 'America/New_York', hour: 'numeric', hour12: false })
    );

    // If past 8:55 AM ET and no pre-market report, generate one
    if (etHour >= 9 && !existingTypes.has('pre-market')) {
      console.log('[Scheduler] Missed pre-market report detected, generating...');
      runAutoReport('pre-market');
    }

    // If past 4:05 PM ET and no post-market report, generate one
    if (etHour >= 17 && !existingTypes.has('post-market')) {
      console.log('[Scheduler] Missed post-market report detected, generating...');
      runAutoReport('post-market');
    }
  } catch {
    // DB might not be initialized yet on first run
  }
}

export function startScheduler() {
  // Pre-market: 9:25 AM ET (5 min before open at 9:30 AM ET), Mon-Fri
  cron.schedule('25 9 * * 1-5', () => {
    console.log('[Scheduler] Running pre-market report...');
    runAutoReport('pre-market');
  }, { timezone: 'America/New_York' });

  // Post-market: 4:05 PM ET (5 min after close at 4:00 PM ET), Mon-Fri
  cron.schedule('5 16 * * 1-5', () => {
    console.log('[Scheduler] Running post-market report...');
    runAutoReport('post-market');
  }, { timezone: 'America/New_York' });

  // Daily cleanup at 3:00 AM KST
  cron.schedule('0 3 * * *', () => {
    cleanupOldReports(30);
  }, { timezone: 'Asia/Seoul' });

  console.log('[Scheduler] Cron jobs initialized');
  console.log('  Pre-market:  9:25 AM ET Mon-Fri (22:25 KST DST / 23:25 KST non-DST)');
  console.log('  Post-market: 4:05 PM ET Mon-Fri (05:05 KST DST / 06:05 KST non-DST)');

  // Check for missed reports on startup
  checkMissedReports();
}

// Export for manual triggering via API
export { runAutoReport };
