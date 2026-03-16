import React, { useState, useEffect, useCallback } from 'react';
import { DailyReport, ReportListItem } from '../types';
import ReportTimeline from './ReportTimeline';

const ARTICLE_COUNT_OPTIONS = [3, 5, 7, 10, 15, 20];

type SectionType = 'index' | 'trend' | 'issues' | 'sector' | 'unknown';

interface Section {
  type: SectionType;
  header: string;
  lines: string[];
}

const SECTION_MAP: Record<string, { type: SectionType; emoji: string; color: string }> = {
  '주요 지수 종가': { type: 'index',  emoji: '📊', color: 'text-violet-400' },
  '시장 동향':      { type: 'trend',  emoji: '📈', color: 'text-blue-400'   },
  '핵심 이슈':      { type: 'issues', emoji: '🔑', color: 'text-amber-400'  },
  '주목 섹터/종목': { type: 'sector', emoji: '⚠️', color: 'text-emerald-400' },
};

function parseMarketSummary(text: string): Section[] {
  const sections: Section[] = [];
  let current: Section | null = null;

  for (const raw of text.split('\n')) {
    const line = raw.trim();
    const headerMatch = line.match(/^\[(.+)\]$/);
    if (headerMatch) {
      if (current) sections.push(current);
      const key = headerMatch[1];
      const meta = SECTION_MAP[key];
      current = {
        type: meta?.type ?? 'unknown',
        header: key,
        lines: [],
      };
    } else if (current) {
      current.lines.push(raw);
    } else if (line) {
      // text before any section header (e.g. old-format data)
      if (!sections.length) {
        current = { type: 'unknown', header: '', lines: [raw] };
      }
    }
  }
  if (current) sections.push(current);

  // fallback: no sections parsed → render as-is
  if (!sections.length) {
    return [{ type: 'unknown', header: '', lines: text.split('\n') }];
  }
  return sections;
}

const MarketSummary: React.FC<{ text: string }> = ({ text }) => {
  const sections = parseMarketSummary(text);

  // fallback for old-format (no section headers)
  if (sections.length === 1 && sections[0].type === 'unknown' && !sections[0].header) {
    return (
      <div className="text-slate-200 leading-relaxed whitespace-pre-line text-sm">
        {text}
      </div>
    );
  }

  return (
    <div className="space-y-5">
      {sections.map((section, si) => {
        const meta = SECTION_MAP[section.header];
        const body = section.lines.join('\n').trim();
        if (!body && !section.header) return null;

        return (
          <div key={si}>
            {section.header && (
              <div className="flex items-center gap-2 mb-2">
                {meta && <span className="text-base leading-none">{meta.emoji}</span>}
                <h4 className={`text-sm font-semibold ${meta?.color ?? 'text-slate-300'}`}>
                  {section.header}
                </h4>
                <div className="flex-1 h-px bg-slate-700/70" />
              </div>
            )}
            <div className="space-y-1 pl-1">
              {body.split('\n').map((line, li) => {
                const trimmed = line.trim();
                if (!trimmed) return <div key={li} className="h-1" />;
                const isBullet = trimmed.startsWith('•');
                if (isBullet) {
                  return (
                    <div key={li} className="flex items-start gap-2 text-sm">
                      <span className={`mt-0.5 font-bold ${meta?.color ?? 'text-slate-400'}`}>•</span>
                      <span className="text-slate-200 leading-relaxed">{trimmed.slice(1).trim()}</span>
                    </div>
                  );
                }
                return (
                  <p key={li} className="text-slate-300 text-sm leading-relaxed">
                    {trimmed}
                  </p>
                );
              })}
            </div>
          </div>
        );
      })}
    </div>
  );
};

const DailyReportView: React.FC = () => {
  const [report, setReport] = useState<DailyReport | null>(null);
  const [reportList, setReportList] = useState<ReportListItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [generating, setGenerating] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [articleCount, setArticleCount] = useState(10);

  const fetchLatestReport = useCallback(async () => {
    try {
      const res = await fetch('/api/reports/latest');
      const data = await res.json();
      if (data) setReport(data);
    } catch (err) {
      console.error('Failed to fetch latest report:', err);
    }
  }, []);

  const fetchReportList = useCallback(async () => {
    try {
      const res = await fetch('/api/reports?limit=14');
      const data = await res.json();
      setReportList(data.reports || []);
    } catch (err) {
      console.error('Failed to fetch report list:', err);
    }
  }, []);

  const loadReport = useCallback(async (id: number) => {
    setLoading(true);
    try {
      const res = await fetch(`/api/reports/${id}`);
      const data = await res.json();
      if (data) setReport(data);
    } catch (err) {
      setError('리포트를 불러오지 못했습니다.');
    } finally {
      setLoading(false);
    }
  }, []);

  const handleDelete = useCallback(async (id: number) => {
    try {
      const res = await fetch(`/api/reports/${id}`, { method: 'DELETE' });
      if (!res.ok) throw new Error('Delete failed');

      if (report?.id === id) {
        setReport(null);
      }
      await fetchReportList();
      await fetchLatestReport();
    } catch {
      setError('리포트 삭제에 실패했습니다.');
    }
  }, [report, fetchReportList, fetchLatestReport]);

  const handleGenerate = async (type: 'pre-market' | 'post-market') => {
    setGenerating(true);
    try {
      await fetch('/api/reports/generate', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ type, articleCount }),
      });
      let attempts = 0;
      const poll = setInterval(async () => {
        attempts++;
        await fetchLatestReport();
        await fetchReportList();
        if (attempts >= 30) clearInterval(poll);
        const currentReport = await fetch('/api/reports/latest').then(r => r.json());
        if (currentReport && (!report || currentReport.id !== report.id)) {
          setReport(currentReport);
          setGenerating(false);
          clearInterval(poll);
        }
      }, 10000);
    } catch {
      setError('리포트 생성에 실패했습니다.');
      setGenerating(false);
    }
  };

  useEffect(() => {
    const init = async () => {
      setLoading(true);
      await Promise.all([fetchLatestReport(), fetchReportList()]);
      setLoading(false);
    };
    init();
  }, [fetchLatestReport, fetchReportList]);

  const formatDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('ko-KR', {
      year: 'numeric',
      month: 'long',
      day: 'numeric',
      hour: '2-digit',
      minute: '2-digit',
    });
  };

  const typeLabel = (type: string) =>
    type === 'pre-market' ? '개장 전 브리핑' : '폐장 후 정리';

  const typeBadgeColor = (type: string) =>
    type === 'pre-market'
      ? 'bg-blue-500/20 text-blue-400 border-blue-500/30'
      : 'bg-purple-500/20 text-purple-400 border-purple-500/30';

  if (loading) {
    return (
      <div className="flex items-center justify-center py-20">
        <div className="text-center">
          <svg className="animate-spin h-8 w-8 text-blue-500 mx-auto mb-4" fill="none" viewBox="0 0 24 24">
            <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
            <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z" />
          </svg>
          <p className="text-slate-400">리포트를 불러오는 중...</p>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6">
      {/* Controls: Article count + Generate buttons */}
      <div className="bg-slate-900 border border-slate-700 rounded-xl p-4">
        <div className="flex flex-col sm:flex-row sm:items-center gap-3">
          {/* Article count selector */}
          <div className="flex items-center gap-2">
            <label className="text-slate-400 text-sm whitespace-nowrap">기사 개수</label>
            <select
              value={articleCount}
              onChange={(e) => setArticleCount(parseInt(e.target.value))}
              className="px-3 py-1.5 bg-slate-700 border border-slate-600 rounded-lg text-white text-sm focus:outline-none focus:ring-2 focus:ring-blue-500 focus:border-transparent"
            >
              {ARTICLE_COUNT_OPTIONS.map(n => (
                <option key={n} value={n}>{n}개</option>
              ))}
            </select>
          </div>

          {/* Generate buttons */}
          <div className="flex gap-2 sm:ml-auto">
            <button
              onClick={() => handleGenerate('pre-market')}
              disabled={generating}
              className={`flex-1 sm:flex-none px-4 py-2.5 rounded-lg font-medium text-sm transition-all flex items-center justify-center gap-2 ${
                generating
                  ? 'bg-slate-700 text-slate-500 cursor-not-allowed'
                  : 'bg-blue-500/20 text-blue-400 border border-blue-500/30 hover:bg-blue-500/30'
              }`}
            >
              {generating ? (
                <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
              ) : (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
              )}
              개장 전
            </button>
            <button
              onClick={() => handleGenerate('post-market')}
              disabled={generating}
              className={`flex-1 sm:flex-none px-4 py-2.5 rounded-lg font-medium text-sm transition-all flex items-center justify-center gap-2 ${
                generating
                  ? 'bg-slate-700 text-slate-500 cursor-not-allowed'
                  : 'bg-purple-500/20 text-purple-400 border border-purple-500/30 hover:bg-purple-500/30'
              }`}
            >
              {generating ? (
                <svg className="animate-spin h-4 w-4" fill="none" viewBox="0 0 24 24">
                  <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
                  <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z" />
                </svg>
              ) : (
                <svg className="w-4 h-4" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                  <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 6v6m0 0v6m0-6h6m-6 0H6" />
                </svg>
              )}
              폐장 후
            </button>
          </div>
        </div>

      </div>

      {error && (
        <div className="bg-red-900/20 border border-red-500/50 p-4 rounded-xl text-red-400">
          {error}
        </div>
      )}

      {/* Latest Report */}
      {report ? (
        <div className="bg-slate-900 border border-slate-700 rounded-2xl overflow-hidden">
          {/* Report Header */}
          <div className="px-4 sm:px-6 py-4 border-b border-slate-700 flex flex-col sm:flex-row sm:items-center sm:justify-between gap-2">
            <div className="flex items-center gap-3">
              <span className={`px-3 py-1 rounded-full text-xs font-medium border ${typeBadgeColor(report.type)}`}>
                {typeLabel(report.type)}
              </span>
              <span className="text-slate-400 text-sm">
                {formatDate(report.generated_at)}
              </span>
            </div>
            <div className="text-slate-500 text-xs">
              {report.articles?.length || 0}개 기사
            </div>
          </div>

          {/* Market Summary */}
          <div className="px-6 py-5 border-b border-slate-700/50">
            <h3 className="text-slate-300 font-semibold text-sm uppercase tracking-wide mb-4">
              시장 요약
            </h3>
            <MarketSummary text={report.market_summary} />
          </div>

          {/* Articles */}
          {report.articles && report.articles.length > 0 && (
            <div className="px-6 py-5">
              <h3 className="text-slate-300 font-semibold text-sm uppercase tracking-wide mb-4">
                주요 기사 ({report.articles.length})
              </h3>
              <div className="space-y-4">
                {report.articles.map((article, idx) => (
                  <article
                    key={article.id || idx}
                    className="bg-slate-800 border border-slate-700/50 rounded-lg p-4 hover:border-slate-600 transition-colors"
                  >
                    <a
                      href={article.link}
                      target="_blank"
                      rel="noopener noreferrer"
                      className="group"
                    >
                      <h4 className="text-white font-semibold group-hover:text-blue-400 transition-colors mb-2 text-base leading-snug">
                        {article.title}
                      </h4>
                    </a>
                    <div className="flex items-center gap-2 mb-3">
                      {article.source && (
                        <span className="bg-slate-700 px-2 py-0.5 rounded text-xs text-slate-300">
                          {article.source}
                        </span>
                      )}
                      {article.pub_date && (
                        <span className="text-xs text-slate-500">
                          {new Date(article.pub_date).toLocaleDateString('ko-KR')}
                        </span>
                      )}
                    </div>
                    {article.summary && (
                      <div>
                        <span className="inline-block text-xs bg-slate-700 text-slate-400 px-2 py-0.5 rounded-full mb-1.5">AI 분석</span>
                        <p className="text-slate-400 text-sm leading-relaxed mb-2">
                          {article.summary}
                        </p>
                      </div>
                    )}
                    {article.investment_points && article.investment_points.length > 0 && (
                      <div className="mt-2 space-y-1">
                        {article.investment_points.map((point, i) => (
                          <div key={i} className="flex items-start gap-2 text-xs">
                            <span className="text-slate-400 mt-0.5">•</span>
                            <span className="text-slate-300">{point}</span>
                          </div>
                        ))}
                      </div>
                    )}
                  </article>
                ))}
              </div>
            </div>
          )}
        </div>
      ) : (
        <div className="text-center py-20 bg-slate-800/20 rounded-2xl border border-dashed border-slate-700">
          <div className="w-16 h-16 bg-slate-800 rounded-full flex items-center justify-center mx-auto mb-4 text-slate-500">
            <svg className="w-8 h-8" fill="none" stroke="currentColor" viewBox="0 0 24 24">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M9 12h6m-6 4h6m2 5H7a2 2 0 01-2-2V5a2 2 0 012-2h5.586a1 1 0 01.707.293l5.414 5.414a1 1 0 01.293.707V19a2 2 0 01-2 2z" />
            </svg>
          </div>
          <p className="text-slate-400 text-lg">아직 생성된 리포트가 없습니다.</p>
          <p className="text-slate-600 text-sm mt-1">위 버튼을 눌러 수동으로 생성하거나, 스케줄된 시간에 자동 생성됩니다.</p>
        </div>
      )}

      {/* Report Timeline */}
      {reportList.length > 1 && (
        <ReportTimeline
          reports={reportList}
          currentReportId={report?.id}
          onSelect={loadReport}
          onDelete={handleDelete}
        />
      )}

    </div>
  );
};

export default DailyReportView;
