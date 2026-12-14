import type { Formation } from "@/types/formation";

export interface CVProfile {
  jenjang: string[];
  jurusan: string[];
  kota: string;
  provinsi: string;
  skills: string[];
  hasStr: boolean;
  fileName?: string;
  charCount?: number;
}

export type LocationMatchMode = "prefer" | "strict" | "all";
export type CVSortOption =
  | "score"
  | "gaji_desc"
  | "kuota_desc"
  | "jurusan_sempit";

export interface CVMatchPreferences {
  locationMode: LocationMatchMode;
  kategori: "" | "CPNS" | "PPPK";
  sort: CVSortOption;
  gajiMin: number;
}

export interface CVRecommendation {
  formation: Formation;
  score: number; // 0 - 100
  matchedJenjang: string[];
  matchedJurusan: string[];
  matchedSkills: string[];
  locationMatch: "kota" | "provinsi" | "nasional" | "none";
  reasons: string[];
}

export interface CVAnalyzeResponse {
  profile: CVProfile;
  recommendations: CVRecommendation[];
  totalMatched: number;
  offset: number;
  limit: number;
  hasMore: boolean;
  lastUpdated: string;
}

export const DEFAULT_CV_PREFERENCES: CVMatchPreferences = {
  locationMode: "prefer",
  kategori: "",
  sort: "score",
  gajiMin: 0,
};
