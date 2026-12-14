import React, { Suspense } from "react";
import {
  getFilterFacets,
  queryFormations,
} from "@/lib/formations-service";
import { DEFAULT_FILTERS } from "@/types/formation";
import { FormationsExplorer } from "@/components/formations-explorer";

function ExplorerFallback() {
  return (
    <div className="min-h-screen bg-[#f7f7f5] px-4 sm:px-6 py-8">
      <div className="mx-auto max-w-7xl space-y-6 animate-pulse">
        <div className="h-10 w-64 rounded-xl bg-slate-200" />
        <div className="flex gap-7">
          <div className="hidden lg:block w-[300px] h-[540px] rounded-2xl bg-white border border-slate-200" />
          <div className="flex-1 space-y-3">
            <div className="h-44 rounded-2xl bg-white border border-slate-200" />
            <div className="h-44 rounded-2xl bg-white border border-slate-200" />
            <div className="h-44 rounded-2xl bg-white border border-slate-200" />
          </div>
        </div>
      </div>
    </div>
  );
}

export default async function HomePage() {
  const [initialResponse, { facets }] = await Promise.all([
    queryFormations(DEFAULT_FILTERS),
    getFilterFacets(),
  ]);

  return (
    <Suspense fallback={<ExplorerFallback />}>
      <FormationsExplorer
        initialResponse={initialResponse}
        facets={facets}
      />
    </Suspense>
  );
}
