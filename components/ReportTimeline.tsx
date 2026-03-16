import React from 'react';
import { ReportListItem } from '../types';

interface Props {
  reports: ReportListItem[];
  currentReportId?: number;
  onSelect: (id: number) => void;
  onDelete: (id: number) => void;
}

const ReportTimeline: React.FC<Props> = ({ reports, currentReportId, onSelect, onDelete }) => {
  const formatShortDate = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleDateString('ko-KR', { month: 'short', day: 'numeric' });
  };

  const formatTime = (dateStr: string) => {
    const date = new Date(dateStr);
    return date.toLocaleTimeString('ko-KR', { hour: '2-digit', minute: '2-digit' });
  };

  const handleDelete = (e: React.MouseEvent, id: number) => {
    e.stopPropagation();
    if (confirm('이 리포트를 삭제하시겠습니까?')) {
      onDelete(id);
    }
  };

  return (
    <div className="bg-slate-900 border border-slate-700 rounded-xl p-4">
      <h3 className="text-slate-400 font-medium text-sm mb-3">이전 리포트</h3>
      <div className="flex flex-wrap gap-2">
        {reports.map((r) => (
          <div
            key={r.id}
            className={`relative group px-3 py-2 rounded-lg text-xs font-medium transition-all border cursor-pointer ${
              r.id === currentReportId
                ? 'bg-blue-500/20 text-blue-400 border-blue-500/30'
                : 'bg-slate-800 text-slate-400 border-slate-700 hover:border-slate-500 hover:text-slate-200'
            }`}
            onClick={() => onSelect(r.id)}
          >
            {/* Delete button */}
            <button
              onClick={(e) => handleDelete(e, r.id)}
              className="absolute -top-2 -right-2 w-6 h-6 bg-red-500/80 hover:bg-red-500 text-white rounded-full flex items-center justify-center text-xs transition-opacity opacity-100 md:opacity-0 md:group-hover:opacity-100 focus:outline-none focus:ring-2 focus:ring-red-500/60"
            >
              <svg className="w-3.5 h-3.5" fill="none" stroke="currentColor" viewBox="0 0 24 24">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
              </svg>
            </button>
            <div className="flex items-center gap-1.5">
              <span
                className={`w-1.5 h-1.5 rounded-full ${
                  r.type === 'pre-market' ? 'bg-blue-400' : 'bg-purple-400'
                }`}
              />
              <span>{formatShortDate(r.generated_at)}</span>
              <span className="text-slate-400">{formatTime(r.generated_at)}</span>
            </div>
            <div className="text-slate-400 mt-0.5">
              {r.type === 'pre-market' ? '개장 전' : '폐장 후'} · {r.article_count}건
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};

export default ReportTimeline;
