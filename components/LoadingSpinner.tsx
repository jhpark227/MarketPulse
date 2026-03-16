
import React from 'react';

const LoadingSpinner: React.FC = () => {
  return (
    <div className="flex flex-col items-center justify-center py-20 space-y-4">
      <div className="relative">
        <div className="w-16 h-16 border-4 border-blue-500/20 rounded-full"></div>
        <div className="w-16 h-16 border-4 border-t-blue-500 rounded-full animate-spin absolute top-0 left-0"></div>
      </div>
      <div className="text-center">
        <p className="text-lg font-medium text-slate-200 animate-pulse">Scanning Global Markets...</p>
        <p className="text-sm text-slate-500">Retrieving real-time data from financial networks</p>
      </div>
    </div>
  );
};

export default LoadingSpinner;
