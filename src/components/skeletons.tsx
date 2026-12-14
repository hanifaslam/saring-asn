import React from "react";

export function FormationCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
    >
      <div className="space-y-3 p-4 sm:p-5">
        {/* Header row */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex items-center gap-2">
            <div className="skeleton-shimmer h-3.5 w-40 sm:w-52 rounded-md" />
            <div className="skeleton-shimmer h-4 w-12 rounded-md" />
          </div>
          <div className="flex items-center gap-1.5">
            <div className="skeleton-shimmer h-7 w-24 rounded-lg" />
            <div className="skeleton-shimmer h-7 w-7 rounded-lg" />
          </div>
        </div>

        {/* Title & location */}
        <div className="space-y-2">
          <div className="skeleton-shimmer h-5 w-3/5 max-w-sm rounded-md" />
          <div className="flex flex-wrap items-center gap-2">
            <div className="skeleton-shimmer h-3.5 w-64 max-w-full rounded-md" />
            <div className="skeleton-shimmer h-5 w-32 rounded-md" />
          </div>
        </div>

        {/* Education chips */}
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          <div className="skeleton-shimmer h-5 w-10 rounded-md" />
          <div className="skeleton-shimmer h-5 w-28 rounded-md" />
          <div className="skeleton-shimmer h-5 w-24 rounded-md" />
          <div className="skeleton-shimmer h-5 w-20 rounded-md" />
        </div>
      </div>

      {/* 3-column metric strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80 border-t border-slate-100 bg-slate-50/75">
        <div className="px-4 py-3 space-y-1.5">
          <div className="skeleton-shimmer h-3 w-20 rounded" />
          <div className="skeleton-shimmer h-4 w-28 rounded" />
        </div>
        <div className="px-4 py-3 space-y-1.5">
          <div className="skeleton-shimmer h-3 w-24 rounded" />
          <div className="skeleton-shimmer h-4 w-32 rounded" />
        </div>
        <div className="px-4 py-3 space-y-1.5">
          <div className="skeleton-shimmer h-3 w-24 rounded" />
          <div className="skeleton-shimmer h-4 w-28 rounded" />
        </div>
      </div>
    </div>
  );
}

export function RecommendationCardSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="overflow-hidden rounded-2xl border border-slate-200/90 bg-white shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
    >
      <div className="space-y-3 p-4 sm:p-5">
        {/* Top row: score badge + instansi + actions */}
        <div className="flex items-center justify-between gap-3">
          <div className="flex flex-wrap items-center gap-2">
            <div className="skeleton-shimmer h-6 w-24 rounded-lg" />
            <div className="skeleton-shimmer h-3.5 w-44 rounded-md" />
            <div className="skeleton-shimmer h-4 w-11 rounded-md" />
          </div>
          <div className="flex items-center gap-1.5">
            <div className="skeleton-shimmer h-7 w-24 rounded-lg" />
            <div className="skeleton-shimmer h-7 w-7 rounded-lg" />
          </div>
        </div>

        {/* Title & location */}
        <div className="space-y-2">
          <div className="skeleton-shimmer h-5 w-2/3 max-w-md rounded-md" />
          <div className="flex flex-wrap items-center gap-2">
            <div className="skeleton-shimmer h-3.5 w-72 max-w-full rounded-md" />
            <div className="skeleton-shimmer h-5 w-36 rounded-md" />
          </div>
        </div>

        {/* Reason chips */}
        <div className="flex flex-wrap items-center gap-1.5">
          <div className="skeleton-shimmer h-5 w-28 rounded-md" />
          <div className="skeleton-shimmer h-5 w-36 rounded-md" />
          <div className="skeleton-shimmer h-5 w-40 rounded-md" />
        </div>
      </div>

      {/* 4-column footer strip */}
      <div className="grid grid-cols-1 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80 border-t border-slate-100 bg-slate-50/75">
        <div className="px-4 py-3">
          <div className="skeleton-shimmer h-4 w-24 rounded" />
        </div>
        <div className="px-4 py-3">
          <div className="skeleton-shimmer h-4 w-32 rounded" />
        </div>
        <div className="px-4 py-3">
          <div className="skeleton-shimmer h-5 w-28 rounded-md" />
        </div>
        <div className="hidden sm:flex px-4 py-3 justify-end">
          <div className="skeleton-shimmer h-4 w-20 rounded" />
        </div>
      </div>
    </div>
  );
}

export function CompareTableSkeleton() {
  return (
    <div
      aria-hidden="true"
      className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs"
    >
      <div className="grid grid-cols-4 border-b border-slate-200">
        <div className="bg-slate-50 p-4 border-r border-slate-200">
          <div className="skeleton-shimmer h-4 w-24 rounded" />
        </div>
        {Array.from({ length: 3 }).map((_, idx) => (
          <div
            key={idx}
            className="p-4 space-y-2 border-r last:border-r-0 border-slate-200"
          >
            <div className="skeleton-shimmer h-4 w-14 rounded" />
            <div className="skeleton-shimmer h-5 w-4/5 rounded" />
            <div className="skeleton-shimmer h-3.5 w-3/5 rounded" />
          </div>
        ))}
      </div>

      {Array.from({ length: 5 }).map((_, rowIdx) => (
        <div
          key={rowIdx}
          className="grid grid-cols-4 border-b last:border-b-0 border-slate-100"
        >
          <div className="bg-slate-50 p-4 border-r border-slate-200">
            <div className="skeleton-shimmer h-4 w-28 rounded" />
          </div>
          {Array.from({ length: 3 }).map((_, colIdx) => (
            <div
              key={colIdx}
              className="p-4 space-y-1.5 border-r last:border-r-0 border-slate-200"
            >
              <div className="skeleton-shimmer h-4 w-3/4 rounded" />
              <div className="skeleton-shimmer h-3 w-1/2 rounded" />
            </div>
          ))}
        </div>
      ))}
    </div>
  );
}
