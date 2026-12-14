import React from "react";
import { getFilterFacets } from "@/lib/formations-service";
import { CVRecommender } from "@/components/cv-recommender";

export const metadata = {
  title: "Rekomendasi Formasi dari CV — SaringASN 2026",
  description:
    "Unggah CV (PDF/DOCX/TXT) untuk mendapatkan rekomendasi formasi CPNS & PPPK 2026 yang paling sesuai dengan pendidikan, jurusan, keahlian, dan domisili Anda.",
};

export default async function RekomendasiPage() {
  const { facets, lastUpdated } = await getFilterFacets();
  return <CVRecommender facets={facets} lastUpdated={lastUpdated} />;
}
