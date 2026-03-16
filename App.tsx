import React, { useState, useCallback } from 'react';
import { SortOrder, BookmarkedArticle, RssNewsItem } from './types';
import { fetchGoogleNews } from './services/rssService';
import { enrichSingleArticle } from './services/geminiService';
import NewsCard from './components/NewsCard';
import LoadingSpinner from './components/LoadingSpinner';
import DailyReportView from './components/DailyReportView';
import { useLocalStorage } from './hooks/useLocalStorage';
import { useReportPolling } from './hooks/useReportPolling';

type ViewMode = 'search' | 'reports' | 'bookmarks';

interface AppState {
  query: string;
  count: number;
  sortOrder: SortOrder;
  loading: boolean;
  insight: { content: string; sources: any[]; items?: RssNewsItem[] } | null;
  error: string | null;
  viewMode: ViewMode;
}

const App: React.FC = () => {
  const [bookmarks, setBookmarks] = useLocalStorage<BookmarkedArticle[]>('bookmarks', []);
  const [hasNewReport, setHasNewReport] = useLocalStorage<boolean>('hasNewReport', false);

  useReportPolling(
    useCallback(() => setHasNewReport(true), [setHasNewReport]),
    60000
  );

  const [analyzingItems, setAnalyzingItems] = useState<Set<string>>(new Set());

  const [state, setState] = useState<AppState>({
    query: 'stock market',
    count: 5,
    sortOrder: 'hot',
    loading: false,
    insight: null,
    error: null,
    viewMode: 'reports',
  });

  const handleFetch = useCallback(async () => {
    if (!state.query.trim()) {
      setState(prev => ({ ...prev, error: "Please enter a search query" }));
      return;
    }
    setState(prev => ({ ...prev, loading: true, error: null, insight: null }));
    setAnalyzingItems(new Set());
    try {
      const result = await fetchGoogleNews(state.query, state.count, state.sortOrder);
      setState(prev => ({ ...prev, loading: false, insight: result }));
    } catch (err) {
      setState(prev => ({
        ...prev,
        loading: false,
        error: err instanceof Error ? err.message : "An unknown error occurred"
      }));
    }
  }, [state.query, state.count, state.sortOrder]);

  const handleAnalyze = useCallback(async (item: RssNewsItem) => {
    const key = item.link;
    setAnalyzingItems(prev => new Set(prev).add(key));
    try {
      const enrichment = await enrichSingleArticle(item);
      if (enrichment) {
        setState(prev => {
          if (!prev.insight?.items) return prev;
          const updatedItems = prev.insight.items.map(i =>
            i.link === key
              ? { ...i, summary: enrichment.summary, investmentPoints: enrichment.investmentPoints }
              : i
          );
          return { ...prev, insight: { ...prev.insight, items: updatedItems } };
        });
      }
    } finally {
      setAnalyzingItems(prev => {
        const next = new Set(prev);
        next.delete(key);
        return next;
      });
    }
  }, []);

  const handleQueryChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    setState(prev => ({ ...prev, query: e.target.value }));
  };

  const handleKeyDown = (e: React.KeyboardEvent<HTMLInputElement>) => {
    if (e.key === 'Enter' && !state.loading) {
      handleFetch();
    }
  };

  const handleCountChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setState(prev => ({ ...prev, count: parseInt(e.target.value) }));
  };

  const handleSortChange = (e: React.ChangeEvent<HTMLSelectElement>) => {
    setState(prev => ({ ...prev, sortOrder: e.target.value as SortOrder }));
  };

  const handleBookmark = (item: RssNewsItem) => {
    const isAlreadyBookmarked = bookmarks.some(b => b.link === item.link);

    if (isAlreadyBookmarked) {
      setBookmarks(prev => prev.filter(b => b.link !== item.link));
    } else {
      const bookmark: BookmarkedArticle = {
        ...item,
        id: Date.now().toString(),
        bookmarkedAt: new Date().toISOString(),
      };
      setBookmarks(prev => [bookmark, ...prev]);
    }
  };

  const isBookmarked = (link: string) => bookmarks.some(b => b.link === link);

  const setViewMode = (mode: ViewMode) => {
    if (mode === 'reports') setHasNewReport(false);
    setState(prev => ({ ...prev, viewMode: mode }));
  };

  const tabClass = (mode: ViewMode) =>
    `px-3 md:px-4 py-3 rounded-lg font-medium transition-all text-sm flex items-center gap-1.5 md:gap-2 focus:outline-none focus:ring-2 focus:ring-blue-500/60 ${state.viewMode === mode
      ? 'bg-blue-500 text-white'
      : 'bg-slate-800 text-slate-400 hover:bg-slate-700 hover:text-white'
    }`;

  return (
    <div className="min-h-screen flex flex-col">
      {/* Header */}
      <header className="sticky top-0 z-50 bg-slate-900/80 backdrop-blur-md border-b border-slate-800">
        <div className="max-w-6xl mx-auto px-4 h-16 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <div className="w-8 h-8 bg-blue-500 rounded flex items-center justify-center">
              <svg className="w-5 h-5 text-white" fill="currentColor" viewBox="0 0 20 20">
                <path d="M2 11a1 1 0 011-1h2a1 1 0 011 1v5a1 1 0 01-1 1H3a1 1 0 01-1-1v-5zM8 7a1 1 0 011-1h2a1 1 0 011 1v9a1 1 0 01-1 1H9a1 1 0 01-1-1V7zM14 4a1 1 0 011-1h2a1 1 0 011 1v12a1 1 0 01-1 1h-2a1 1 0 01-1-1V4z" />
              </svg>
            </div>
            <h1 className="text-xl font-bold tracking-tight text-white"><span className="hidden sm:inline">Finance</span><span className="text-blue-500">Pulse</span> <span className="hidden sm:inline">AI</span></h1>
          </div>
          <nav className="flex items-center gap-2">
            <button onClick={() => setViewMode('reports')} className={tabClass('reports')}>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
              </svg>
              <span className="hidden md:inline">Daily Reports</span>
              <span className="md:hidden">Reports</span>
              {hasNewReport && (
                <span className="w-2 h-2 bg-red-500 rounded-full" />
              )}
            </button>
            <button onClick={() => setViewMode('search')} className={tabClass('search')}>
              <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
              </svg>
              <span className="hidden md:inline">Search</span>
            </button>
            <button onClick={() => setViewMode('bookmarks')} className={tabClass('bookmarks')}>
              <svg className="w-4 h-4" fill="currentColor" viewBox="0 0 20 20">
                <path d="M5 4a2 2 0 012-2h6a2 2 0 012 2v14l-5-2.5L5 18V4z" />
              </svg>
              <span className="hidden md:inline">({bookmarks.length})</span>
            </button>
          </nav>
        </div>
      </header>

      {/* Main Content */}
      <main className="flex-grow max-w-6xl mx-auto w-full px-4 py-8">
        {/* Daily Reports View */}
        {state.viewMode === 'reports' && <DailyReportView />}

        {/* Search View */}
        {state.viewMode === 'search' && (
          <>
            <div className="bg-slate-900 border border-slate-700 rounded-2xl p-6 mb-8">
              <div className="flex flex-col md:flex-row md:items-end gap-4">
                <div className="flex-grow space-y-2">
                  <label htmlFor="query" className="block text-sm font-medium text-slate-400">
                    Search Query
                  </label>
                  <input
                    type="text"
                    id="query"
                    value={state.query}
                    onChange={handleQueryChange}
                    onKeyDown={handleKeyDown}
                    placeholder="e.g., stock market, Tesla, cryptocurrency"
                    className="w-full px-4 py-3 bg-slate-700 border border-slate-600 rounded-lg text-white placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  />
                </div>
                <div className="space-y-2">
                  <label htmlFor="count" className="block text-sm font-medium text-slate-400">
                    Articles
                  </label>
                  <select
                    id="count"
                    value={state.count}
                    onChange={handleCountChange}
                    className="px-4 py-3 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value={3}>3</option>
                    <option value={5}>5</option>
                    <option value={10}>10</option>
                    <option value={15}>15</option>
                    <option value={20}>20</option>
                  </select>
                </div>
                <div className="space-y-2">
                  <label htmlFor="sort" className="block text-sm font-medium text-slate-400">
                    Sort By
                  </label>
                  <select
                    id="sort"
                    value={state.sortOrder}
                    onChange={handleSortChange}
                    className="px-4 py-3 bg-slate-700 border border-slate-600 rounded-lg text-white focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
                  >
                    <option value="hot">Hot/Trending</option>
                    <option value="newest">Newest First</option>
                  </select>
                </div>
                <button
                  onClick={handleFetch}
                  disabled={state.loading}
                  className={`px-8 py-3 rounded-xl font-bold transition-all flex items-center justify-center gap-2 whitespace-nowrap focus:outline-none focus:ring-2 focus:ring-blue-500/60 ${state.loading
                      ? 'bg-slate-700 text-slate-500 cursor-not-allowed'
                      : 'bg-blue-500 hover:bg-blue-600 text-white shadow-lg shadow-blue-500/20 active:scale-95'
                    }`}
                >
                  {state.loading ? (
                    <>
                      <svg className="animate-spin h-5 w-5 text-slate-500" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
                        <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                        <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"></path>
                      </svg>
                      Processing...
                    </>
                  ) : (
                    <>
                      <svg className="w-5 h-5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                      </svg>
                      Search
                    </>
                  )}
                </button>
              </div>
              <p className="mt-4 text-xs text-slate-500">
                Google News RSS provides articles from the last 3-4 days. "Hot/Trending" uses Google's relevance algorithm.
              </p>
            </div>

            <div className="space-y-6">
              {state.error && (
                <div className="bg-red-900/20 border border-red-500/50 p-4 rounded-xl text-red-400 flex items-center gap-3">
                  <svg className="w-5 h-5 flex-shrink-0" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                    <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4m0 4h.01M21 12a9 9 0 11-18 0 9 9 0 0118 0z" />
                  </svg>
                  {state.error}
                </div>
              )}

              {state.loading ? (
                <LoadingSpinner />
              ) : state.insight ? (
                <NewsCard
                  insight={state.insight}
                  onBookmark={handleBookmark}
                  isBookmarked={isBookmarked}
                  onAnalyze={handleAnalyze}
                  analyzingItems={analyzingItems}
                />
              ) : !state.error && (
                <div className="text-center py-20 bg-slate-800/20 rounded-2xl border border-dashed border-slate-700">
                  <div className="w-16 h-16 bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-500">
                    <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-6-6m2-5a7 7 0 11-14 0 7 7 0 0114 0z" />
                    </svg>
                  </div>
                  <p className="text-slate-400 text-lg">Enter a search query to find news.</p>
                  <p className="text-slate-600 text-sm mt-1">Try searching for "Tesla", "Bitcoin", or "interest rate".</p>
                </div>
              )}
            </div>
          </>
        )}

        {/* Bookmarks View */}
        {state.viewMode === 'bookmarks' && (
          <div className="bg-slate-900 border border-slate-700 rounded-xl p-6 shadow-xl">
            <h2 className="text-lg font-semibold text-yellow-400 mb-6 flex items-center gap-2">
              <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                <path d="M5 4a2 2 0 012-2h6a2 2 0 012 2v14l-5-2.5L5 18V4z" />
              </svg>
              Bookmarked Articles ({bookmarks.length})
            </h2>
            {bookmarks.length > 0 ? (
              <div className="space-y-4">
                {bookmarks.map((item) => (
                  <article
                    key={item.id}
                    className="bg-slate-800 border border-slate-700 rounded-lg p-4 hover:border-yellow-500/30 transition-colors"
                  >
                    <div className="flex items-start gap-3">
                      <button
                        onClick={() => handleBookmark(item)}
                        className="mt-1 p-1 rounded text-yellow-500 hover:text-yellow-400 transition-colors focus:outline-none focus:ring-2 focus:ring-yellow-500/50"
                      >
                        <svg className="w-5 h-5" fill="currentColor" viewBox="0 0 20 20">
                          <path d="M5 4a2 2 0 012-2h6a2 2 0 012 2v14l-5-2.5L5 18V4z" />
                        </svg>
                      </button>
                      <a
                        href={item.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex-grow group"
                      >
                        <h3 className="text-white font-medium group-hover:text-yellow-400 transition-colors mb-2">
                          {item.title}
                        </h3>
                        <div className="flex flex-wrap items-center gap-3 text-sm text-slate-500">
                          {item.source && (
                            <span className="bg-slate-700 px-2 py-0.5 rounded text-slate-300">
                              {item.source}
                            </span>
                          )}
                          <span className="text-xs text-slate-600">
                            Saved: {new Date(item.bookmarkedAt).toLocaleDateString()}
                          </span>
                        </div>
                      </a>
                    </div>
                  </article>
                ))}
              </div>
            ) : (
              <div className="flex flex-col items-center py-16 text-slate-400">
                <svg className="w-12 h-12 mb-4 opacity-30" fill="currentColor" viewBox="0 0 20 20">
                  <path d="M5 4a2 2 0 012-2h6a2 2 0 012 2v14l-5-2.5L5 18V4z" />
                </svg>
                <p className="text-base font-medium">저장된 기사가 없습니다</p>
                <p className="text-sm text-slate-600 mt-1">검색 결과에서 북마크 아이콘을 눌러 저장하세요</p>
                <button
                  onClick={() => setViewMode('search')}
                  className="mt-4 px-4 py-2 text-sm bg-slate-700 hover:bg-slate-600 text-slate-300 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-blue-500/60"
                >
                  검색하러 가기
                </button>
              </div>
            )}
          </div>
        )}
      </main>

      {/* Footer */}
      <footer className="border-t border-slate-800 py-8 text-center text-slate-500 text-xs">
        <p>&copy; {new Date().getFullYear()} Finance Pulse AI</p>
      </footer>
    </div>
  );
};

export default App;
