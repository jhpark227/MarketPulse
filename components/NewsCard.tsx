import React from 'react';
import { Sparkles } from 'lucide-react';
import { NewsInsight, RssNewsItem } from '../types';

interface NewsCardProps {
  insight: NewsInsight;
  onBookmark?: (item: RssNewsItem) => void;
  isBookmarked?: (link: string) => boolean;
  onAnalyze?: (item: RssNewsItem) => void;
  analyzingItems?: Set<string>;
}

const formatDate = (dateString: string): string => {
  try {
    const date = new Date(dateString);
    return date.toLocaleDateString('ko-KR', {
      month: 'short',
      day: 'numeric',
      year: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  } catch {
    return dateString;
  }
};

const NewsCard: React.FC<NewsCardProps> = ({ insight, onBookmark, isBookmarked, onAnalyze, analyzingItems }) => {
  const items = insight.items || [];

  return (
    <div className="bg-slate-900 border border-slate-700 rounded-xl p-6 shadow-xl motion-safe:animate-in motion-safe:fade-in motion-safe:slide-in-from-bottom-4 motion-safe:duration-500">
      <h2 className="text-lg font-semibold text-blue-400 mb-6">
        {insight.content}
      </h2>

      {items.length > 0 ? (
        <div className="space-y-4">
          {items.map((item, idx) => {
            const bookmarked = isBookmarked?.(item.link) ?? false;

            const isAnalyzing = analyzingItems?.has(item.link) ?? false;
            const hasAnalysis = !!(item.summary);

            return (
              <article
                key={idx}
                className="bg-slate-800 border border-slate-700 rounded-lg p-4 hover:border-blue-500/30 transition-colors"
              >
                <div className="flex items-start gap-3">
                  {onBookmark && (
                    <button
                      onClick={() => onBookmark(item)}
                      className={`mt-0.5 p-2 -ml-2 rounded-lg transition-colors focus:outline-none focus:ring-2 focus:ring-yellow-500/50 ${
                        bookmarked
                          ? 'text-yellow-500 hover:text-yellow-400'
                          : 'text-slate-600 hover:text-yellow-500'
                      }`}
                      title={bookmarked ? 'Remove bookmark' : 'Add bookmark'}
                    >
                      <svg className="w-5 h-5" fill={bookmarked ? 'currentColor' : 'none'} stroke="currentColor" viewBox="0 0 20 20">
                        <path strokeWidth={bookmarked ? 0 : 1.5} d="M5 4a2 2 0 012-2h6a2 2 0 012 2v14l-5-2.5L5 18V4z" />
                      </svg>
                    </button>
                  )}
                  <div className="flex-grow">
                    <div className="flex items-start justify-between gap-3 mb-2">
                      <a
                        href={item.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="group flex-grow"
                      >
                        <h3 className="text-white font-medium group-hover:text-blue-400 transition-colors">
                          {item.title}
                        </h3>
                      </a>
                      {onAnalyze && !hasAnalysis && (
                        <button
                          onClick={() => onAnalyze(item)}
                          disabled={isAnalyzing}
                          title="Analyze"
                          className={`flex-shrink-0 p-1.5 rounded-lg transition-all focus:outline-none focus:ring-2 focus:ring-blue-500/60 ${
                            isAnalyzing
                              ? 'text-slate-500 cursor-not-allowed'
                              : 'text-slate-400 hover:text-blue-400 hover:bg-slate-700 active:scale-95'
                          }`}
                        >
                          {isAnalyzing ? (
                            <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
                            </svg>
                          ) : (
                            <Sparkles className="w-4 h-4" />
                          )}
                        </button>
                      )}
                    </div>
                    <div className="flex flex-wrap items-center gap-3 text-sm text-slate-500">
                      {item.source && (
                        <span className="bg-slate-700 px-2 py-0.5 rounded text-slate-300">
                          {item.source}
                        </span>
                      )}
                      {item.pubDate && (
                        <span className="flex items-center gap-1">
                          <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                            <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 8v4l3 3m6-3a9 9 0 11-18 0 9 9 0 0118 0z" />
                          </svg>
                          {formatDate(item.pubDate)}
                        </span>
                      )}
                      <a
                        href={item.link}
                        target="_blank"
                        rel="noopener noreferrer"
                        className="flex items-center gap-1 text-blue-500 ml-auto hover:text-blue-400 transition-colors"
                      >
                        Read more
                        <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                          <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M10 6H6a2 2 0 00-2 2v10a2 2 0 002 2h10a2 2 0 002-2v-4M14 4h6m0 0v6m0-6L10 14" />
                        </svg>
                      </a>
                    </div>

                    {/* Summary & Investment Points */}
                    {item.summary && (
                      <div className="mt-3 pt-3 border-t border-slate-700/50">
                        <div className="flex items-center gap-1.5 mb-2">
                          <span className="text-xs bg-slate-700 text-slate-400 px-2 py-0.5 rounded-full">AI 분석</span>
                        </div>
                        <p className="text-sm text-slate-300 leading-relaxed mb-3">
                          {item.summary}
                        </p>
                        {item.investmentPoints && item.investmentPoints.length > 0 && (
                          <div className="space-y-1.5">
                            <h4 className="text-xs font-semibold text-slate-300 uppercase tracking-wider">
                              투자 포인트
                            </h4>
                            <ul className="space-y-1">
                              {item.investmentPoints.map((point, pointIdx) => (
                                <li key={pointIdx} className="flex items-start gap-2 text-sm text-slate-400">
                                  <svg className="w-3 h-3 text-slate-400 mt-1 flex-shrink-0" fill="currentColor" viewBox="0 0 20 20">
                                    <path fillRule="evenodd" d="M10 18a8 8 0 100-16 8 8 0 000 16zm3.707-9.293a1 1 0 00-1.414-1.414L9 10.586 7.707 9.293a1 1 0 00-1.414 1.414l2 2a1 1 0 001.414 0l4-4z" clipRule="evenodd" />
                                  </svg>
                                  <span>{point}</span>
                                </li>
                              ))}
                            </ul>
                          </div>
                        )}
                      </div>
                    )}
                  </div>
                </div>
              </article>
            );
          })}
        </div>
      ) : (
        <p className="text-slate-400">No news items available.</p>
      )}
    </div>
  );
};

export default NewsCard;
