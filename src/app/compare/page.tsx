import React, { Suspense } from "react";
import { getFilterFacets } from "@/lib/formations-service";
import { CompareView } from "@/components/compare-view";

export const metadata = {
  title: "Bandingkan Formasi — SaringASN 2026",
  description:
    "Bandingkan 2 hingga 3 formasi ASN 2026 secara berdampingan lengkap dengan highlight gaji tertinggi, kuota terbanyak, dan rasio persaingan terendah.",
};

export default async function ComparePage() {
  const { lastUpdated } = await getFilterFacets();

  return (
    <Suspense
      fallback={
        <div className="min-h-screen bg-[#f7f7f5] p-8">
          <div className="mx-auto max-w-6xl h-96 rounded-2xl border border-slate-200 bg-white animate-pulse" />
        </div>
      }
    >
      <CompareView lastUpdated={lastUpdated} />
    </Suspense>
  );
}
