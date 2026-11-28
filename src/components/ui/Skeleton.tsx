import React from 'react';

export function DashboardSkeleton() {
  return (
    <div className="space-y-6 animate-pulse">
      <div className="grid grid-cols-2 lg:grid-cols-4 gap-4">
        {[1, 2, 3, 4].map((i) => (
          <div key={i} className="bg-white border border-slate-200 rounded-xl p-5 h-28">
            <div className="h-3 w-24 bg-slate-200 rounded" />
            <div className="h-7 w-20 bg-slate-200 rounded mt-3" />
            <div className="h-3 w-32 bg-slate-100 rounded mt-3" />
          </div>
        ))}
      </div>
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6">
        <div className="lg:col-span-2 bg-white border border-slate-200 rounded-xl h-80 p-5">
          <div className="h-4 w-48 bg-slate-200 rounded mb-4" />
          <div className="h-60 bg-slate-100 rounded" />
        </div>
        <div className="bg-white border border-slate-200 rounded-xl h-80 p-5">
          <div className="h-4 w-40 bg-slate-200 rounded mb-4" />
          <div className="space-y-3">
            {[1, 2, 3, 4].map((r) => (
              <div key={r} className="h-12 bg-slate-100 rounded" />
            ))}
          </div>
        </div>
      </div>
    </div>
  );
}

export function TableSkeleton({ rows = 5 }: { rows?: number }) {
  return (
    <div className="divide-y divide-slate-200 animate-pulse">
      {Array.from({ length: rows }).map((_, idx) => (
        <div key={idx} className="px-5 py-3.5 flex items-center justify-between gap-4">
          <div className="space-y-2 flex-1">
            <div className="h-3.5 w-48 bg-slate-200 rounded" />
            <div className="h-3 w-28 bg-slate-100 rounded" />
          </div>
          <div className="h-4 w-20 bg-slate-200 rounded" />
        </div>
      ))}
    </div>
  );
}
