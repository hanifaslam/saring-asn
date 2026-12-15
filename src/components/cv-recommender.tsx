"use client";

import React, { useCallback, useRef, useState } from "react";
import Link from "next/link";
import {
  ArrowLeft,
  ArrowRight,
  Bookmark,
  Building2,
  Check,
  CheckCircle2,
  FileText,
  Globe2,
  Loader2,
  MapPin,
  Plus,
  RefreshCw,
  ShieldCheck,
  Upload,
  Users,
  Wallet,
  X,
} from "lucide-react";
import type { FilterFacets, Formation } from "@/types/formation";
import {
  DEFAULT_CV_PREFERENCES,
  type CVAnalyzeResponse,
  type CVMatchPreferences,
  type CVProfile,
  type CVRecommendation,
  type CVSortOption,
  type LocationMatchMode,
} from "@/types/cv";
import { useAppState } from "@/context/app-state";
import { Navbar } from "@/components/navbar";
import { JurusanAutocomplete } from "@/components/jurusan-autocomplete";
import { SearchableSelect } from "@/components/searchable-select";
import { FormationDetailDialog } from "@/components/formation-detail-dialog";
import { PaginationBar } from "@/components/pagination-bar";
import { RecommendationCardSkeleton } from "@/components/skeletons";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn, formatNumber, formatSalaryRange } from "@/lib/utils";

interface CVRecommenderProps {
  facets: FilterFacets;
  lastUpdated: string;
}

const SAMPLE_CV_TEXT = `BUDI SANTOSO, S.Kom
Kota Semarang, Jawa Tengah | budi.santoso@email.com

PENDIDIKAN
S-1 Teknik Informatika — Universitas Diponegoro (2019 - 2023), IPK 3.74

PENGALAMAN KERJA
Software Engineer & Data Analyst — PT Solusi Digital Nusantara (2023 - 2026)
- Mengembangkan aplikasi web internal berbasis React, TypeScript, Next.js, dan Python
- Membangun pipeline pengolahan data, dashboard SQL, dan analisis pelaporan operasional

KEAHLIAN
Python, TypeScript, React, SQL, Sistem Informasi, Analisis Data, Administrasi & Pelaporan`;

export function CVRecommender({ facets, lastUpdated }: CVRecommenderProps) {
  const {
    isBookmarked,
    toggleBookmark,
    isInCompare,
    toggleCompare,
    hydrated,
    showToast,
  } = useAppState();

  const fileInputRef = useRef<HTMLInputElement>(null);
  const [inputMode, setInputMode] = useState<"file" | "text">("file");
  const [pastedText, setPastedText] = useState("");
  const [isDragging, setIsDragging] = useState(false);
  const [analyzing, setAnalyzing] = useState(false);
  const [rematching, setRematching] = useState(false);
  const [page, setPage] = useState(1);
  const [pageSize, setPageSize] = useState(20);
  const [error, setError] = useState<string | null>(null);
  const resultsTopRef = useRef<HTMLDivElement>(null);

  const [result, setResult] = useState<CVAnalyzeResponse | null>(null);
  const [preferences, setPreferences] = useState<CVMatchPreferences>(
    DEFAULT_CV_PREFERENCES
  );
  const [showUploader, setShowUploader] = useState(true);
  const [selectedDetail, setSelectedDetail] = useState<Formation | null>(null);
  const [jurusanAddValue, setJurusanAddValue] = useState("");

  const rematchAbortRef = useRef<AbortController | null>(null);

  const runRematch = useCallback(
    async (
      nextProfile: CVProfile,
      nextPrefs: CVMatchPreferences,
      nextPage = 1,
      nextPageSize = pageSize
    ) => {
      rematchAbortRef.current?.abort();
      const controller = new AbortController();
      rematchAbortRef.current = controller;

      const startedAt = Date.now();
      setRematching(true);
      setError(null);
      try {
        const res = await fetch("/api/cv/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          signal: controller.signal,
          body: JSON.stringify({
            profile: nextProfile,
            preferences: nextPrefs,
            limit: nextPageSize,
            offset: (nextPage - 1) * nextPageSize,
          }),
        });
        const json = (await res.json()) as CVAnalyzeResponse & {
          error?: string;
        };
        if (!res.ok) {
          throw new Error(json.error ?? "Gagal mencocokkan ulang profil CV.");
        }

        const elapsed = Date.now() - startedAt;
        if (elapsed < 180) {
          await new Promise((resolve) => setTimeout(resolve, 180 - elapsed));
        }

        if (!controller.signal.aborted) {
          setResult(json);
          setPage(nextPage);
          setPageSize(nextPageSize);
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          const msg =
            err instanceof Error ? err.message : "Gagal mencocokkan profil CV.";
          setError(msg);
          showToast(msg, "warning");
        }
      } finally {
        if (!controller.signal.aborted) {
          setRematching(false);
        }
      }
    },
    [pageSize, showToast]
  );

  const handleAnalyzeFile = useCallback(
    async (file: File) => {
      setAnalyzing(true);
      setError(null);
      try {
        const formData = new FormData();
        formData.append("file", file);
        formData.append("preferences", JSON.stringify(preferences));

        const res = await fetch("/api/cv/analyze", {
          method: "POST",
          body: formData,
        });
        const json = (await res.json()) as CVAnalyzeResponse & {
          error?: string;
        };
        if (!res.ok) {
          throw new Error(json.error ?? "Gagal memproses file CV.");
        }
        setResult(json);
        setPage(1);
        setPageSize(json.limit || 20);
        setShowUploader(false);
        showToast(
          `Ditemukan ${formatNumber(json.totalMatched)} formasi cocok dengan CV Anda`,
          "success"
        );
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Gagal memproses file CV.";
        setError(msg);
      } finally {
        setAnalyzing(false);
      }
    },
    [preferences, showToast]
  );

  const handleAnalyzeText = useCallback(
    async (textToAnalyze?: string) => {
      const text = (textToAnalyze ?? pastedText).trim();
      if (text.length < 20) {
        setError("Tempel teks CV minimal 20 karakter untuk dianalisis.");
        return;
      }
      setAnalyzing(true);
      setError(null);
      try {
        const res = await fetch("/api/cv/analyze", {
          method: "POST",
          headers: { "Content-Type": "application/json" },
          body: JSON.stringify({ text, preferences, limit: pageSize, offset: 0 }),
        });
        const json = (await res.json()) as CVAnalyzeResponse & {
          error?: string;
        };
        if (!res.ok) {
          throw new Error(json.error ?? "Gagal menganalisis teks CV.");
        }
        setResult(json);
        setPage(1);
        setShowUploader(false);
        showToast(
          `Ditemukan ${formatNumber(json.totalMatched)} formasi cocok`,
          "success"
        );
      } catch (err) {
        const msg =
          err instanceof Error ? err.message : "Gagal menganalisis teks CV.";
        setError(msg);
      } finally {
        setAnalyzing(false);
      }
    },
    [pastedText, preferences, pageSize, showToast]
  );

  const handlePageChange = (nextPage: number) => {
    if (!result) return;
    runRematch(result.profile, preferences, nextPage, pageSize);
    resultsTopRef.current?.scrollIntoView({ behavior: "smooth", block: "start" });
  };

  const handlePageSizeChange = (nextSize: number) => {
    if (!result) return;
    runRematch(result.profile, preferences, 1, nextSize);
  };

  const handleUpdateProfile = (patch: Partial<CVProfile>) => {
    if (!result) return;
    const nextProfile: CVProfile = { ...result.profile, ...patch };
    setResult({ ...result, profile: nextProfile });
    runRematch(nextProfile, preferences, 1, pageSize);
  };

  const handleUpdatePreferences = (patch: Partial<CVMatchPreferences>) => {
    const nextPrefs = { ...preferences, ...patch };
    setPreferences(nextPrefs);
    if (result) {
      runRematch(result.profile, nextPrefs, 1, pageSize);
    }
  };

  const handleKotaChange = (nextKota: string) => {
    let matchedProv = "";
    if (nextKota) {
      for (const [prov, cities] of Object.entries(facets.kotaByProvinsi)) {
        if (cities.includes(nextKota)) {
          matchedProv = prov;
          break;
        }
      }
    }
    handleUpdateProfile({ kota: nextKota, provinsi: matchedProv });
  };

  const handleDrop = (e: React.DragEvent<HTMLDivElement>) => {
    e.preventDefault();
    setIsDragging(false);
    const file = e.dataTransfer.files?.[0];
    if (file) {
      handleAnalyzeFile(file);
    }
  };

  const getScoreStyle = (score: number) => {
    if (score >= 85) {
      return "border-orange-200 bg-orange-600 text-white";
    }
    if (score >= 70) {
      return "border-blue-200 bg-blue-600 text-white";
    }
    return "border-slate-200 bg-slate-100 text-slate-700";
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar lastUpdated={result?.lastUpdated ?? lastUpdated} />

      <main className="mx-auto w-full max-w-5xl flex-1 px-4 sm:px-6 pt-6 pb-44 sm:pb-32">
        {/* Header */}
        <section className="mb-6 flex flex-col sm:flex-row sm:items-end justify-between gap-4 border-b border-slate-200 pb-5">
          <div className="space-y-1">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-slate-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Kembali ke Pencarian
            </Link>
            <h1 className="pt-1 text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
              Rekomendasi Formasi dari CV
            </h1>
            <p className="max-w-2xl text-xs sm:text-sm leading-relaxed text-slate-600">
              Unggah CV Anda (PDF, DOCX, atau teks) untuk mencocokkan jenjang,
              jurusan, keahlian, uraian tugas, dan domisili terhadap seluruh
              formasi SSCASN 2026.
            </p>
          </div>

          {result && (
            <Button
              variant="outline"
              size="sm"
              onClick={() => setShowUploader((prev) => !prev)}
              className="shrink-0"
            >
              <Upload className="h-3.5 w-3.5" />
              {showUploader ? "Sembunyikan Upload" : "Ganti CV"}
            </Button>
          )}
        </section>

        {/* Upload / Paste Card */}
        {showUploader && (
          <section className="mb-6 rounded-2xl border border-slate-200 bg-white p-5 sm:p-6 shadow-xs space-y-4">
            <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
              <div className="inline-grid grid-cols-2 gap-1 rounded-xl border border-slate-200 bg-slate-100 p-1">
                <button
                  type="button"
                  onClick={() => {
                    setInputMode("file");
                    setError(null);
                  }}
                  className={cn(
                    "inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer",
                    inputMode === "file"
                      ? "bg-white text-slate-900 font-semibold shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  )}
                >
                  <Upload className="h-3.5 w-3.5" />
                  Unggah File CV
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setInputMode("text");
                    setError(null);
                  }}
                  className={cn(
                    "inline-flex items-center justify-center gap-1.5 rounded-lg px-3 py-1.5 text-xs font-medium transition-all cursor-pointer",
                    inputMode === "text"
                      ? "bg-white text-slate-900 font-semibold shadow-xs"
                      : "text-slate-600 hover:text-slate-900"
                  )}
                >
                  <FileText className="h-3.5 w-3.5" />
                  Tempel Teks CV
                </button>
              </div>

              <div className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                <ShieldCheck className="h-3.5 w-3.5 text-blue-600 shrink-0" />
                <span>CV tidak disimpan · diproses sementara di memori</span>
              </div>
            </div>

            {inputMode === "file" ? (
              <div
                onDragOver={(e) => {
                  e.preventDefault();
                  setIsDragging(true);
                }}
                onDragLeave={() => setIsDragging(false)}
                onDrop={handleDrop}
                onClick={() => !analyzing && fileInputRef.current?.click()}
                role="button"
                tabIndex={0}
                onKeyDown={(e) => {
                  if ((e.key === "Enter" || e.key === " ") && !analyzing) {
                    e.preventDefault();
                    fileInputRef.current?.click();
                  }
                }}
                className={cn(
                  "flex flex-col items-center justify-center rounded-2xl border-2 border-dashed px-6 py-10 text-center transition-all cursor-pointer",
                  isDragging
                    ? "border-orange-500 bg-orange-50"
                    : "border-slate-200 bg-slate-50/70 hover:border-blue-400 hover:bg-blue-50/40",
                  analyzing && "pointer-events-none opacity-75"
                )}
              >
                <input
                  ref={fileInputRef}
                  type="file"
                  accept=".pdf,.docx,.txt,application/pdf,application/vnd.openxmlformats-officedocument.wordprocessingml.document,text/plain"
                  className="hidden"
                  onChange={(e) => {
                    const file = e.target.files?.[0];
                    if (file) {
                      handleAnalyzeFile(file);
                      e.target.value = "";
                    }
                  }}
                />

                {analyzing ? (
                  <div className="flex flex-col items-center gap-2.5">
                    <Loader2 className="h-8 w-8 animate-spin text-blue-600" />
                    <p className="text-sm font-semibold text-slate-800">
                      Membaca CV &amp; mencocokkan 30.695 formasi SSCASN 2026...
                    </p>
                  </div>
                ) : (
                  <>
                    <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-orange-200 bg-orange-50 text-orange-600">
                      <Upload className="h-5 w-5" />
                    </div>
                    <p className="text-sm font-semibold text-slate-900">
                      Tarik &amp; lepaskan file CV di sini, atau klik untuk memilih
                    </p>
                    <p className="mt-1 text-xs text-slate-500">
                      Mendukung PDF (berbasis teks/ATS), DOCX, dan TXT · Maks. 5 MB
                    </p>
                    <div className="mt-4 flex flex-wrap items-center justify-center gap-2">
                      <Button type="button" variant="warm" size="sm">
                        Pilih File CV
                      </Button>
                      <Button
                        type="button"
                        variant="outline"
                        size="sm"
                        onClick={(e) => {
                          e.stopPropagation();
                          setPastedText(SAMPLE_CV_TEXT);
                          handleAnalyzeText(SAMPLE_CV_TEXT);
                        }}
                      >
                        Coba Contoh CV
                      </Button>
                    </div>
                  </>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                <textarea
                  value={pastedText}
                  onChange={(e) => setPastedText(e.target.value)}
                  rows={7}
                  placeholder="Tempel ringkasan CV Anda di sini (pendidikan, jurusan, domisili, pengalaman kerja, dan keahlian)..."
                  className="w-full rounded-xl border border-slate-200 bg-slate-50/50 p-3.5 text-xs sm:text-sm leading-relaxed text-slate-900 placeholder:text-slate-400 focus:border-blue-500 focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <button
                    type="button"
                    onClick={() => setPastedText(SAMPLE_CV_TEXT)}
                    className="text-xs font-medium text-blue-600 hover:text-blue-700 cursor-pointer"
                  >
                    Isi dengan contoh CV (S-1 Teknik Informatika · Semarang)
                  </button>
                  <Button
                    type="button"
                    variant="warm"
                    disabled={analyzing || pastedText.trim().length < 20}
                    onClick={() => handleAnalyzeText()}
                  >
                    {analyzing ? (
                      <>
                        <Loader2 className="h-4 w-4 animate-spin" />
                        Menganalisis...
                      </>
                    ) : (
                      <>
                        Cari Rekomendasi Formasi
                        <ArrowRight className="h-4 w-4" />
                      </>
                    )}
                  </Button>
                </div>
              </div>
            )}

            {error && (
              <div
                role="alert"
                className="rounded-xl border border-rose-200 bg-rose-50 px-4 py-3 text-xs font-medium text-rose-700"
              >
                {error}
              </div>
            )}
          </section>
        )}

        {/* Detected Profile & Interactive Controls */}
        {result && (
          <div className="space-y-6">
            <section className="rounded-2xl border border-slate-200 bg-white p-5 shadow-xs space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-100 pb-3.5">
                <div className="flex items-center gap-2">
                  <CheckCircle2 className="h-4 w-4 text-blue-600" />
                  <h2 className="text-sm font-semibold text-slate-900">
                    Profil Terdeteksi dari{" "}
                    <span className="text-blue-700">
                      {result.profile.fileName || "CV Anda"}
                    </span>
                  </h2>
                </div>
                <span className="inline-flex items-center gap-1.5 text-[11px] text-slate-500">
                  {rematching ? (
                    <>
                      <RefreshCw className="h-3 w-3 animate-spin text-blue-600" />
                      Menyegarkan rekomendasi...
                    </>
                  ) : (
                    "Sesuaikan langsung di bawah jika ada yang kurang tepat"
                  )}
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-4">
                {/* Jenjang */}
                <div className="space-y-2">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Jenjang Pendidikan
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {facets.jenjang
                      .filter((j) => j !== "Subspesialis")
                      .map((j) => {
                        const active = result.profile.jenjang.includes(j);
                        return (
                          <button
                            key={j}
                            type="button"
                            onClick={() => {
                              const next = active
                                ? result.profile.jenjang.filter((x) => x !== j)
                                : [...result.profile.jenjang, j];
                              handleUpdateProfile({ jenjang: next });
                            }}
                            className={cn(
                              "rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-all cursor-pointer",
                              active
                                ? "border-blue-600 bg-blue-600 text-white"
                                : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                            )}
                          >
                            {j}
                          </button>
                        );
                      })}
                  </div>
                </div>

                {/* Jurusan */}
                <div className="space-y-2">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Jurusan / Program Studi
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {result.profile.jurusan.map((jur) => (
                      <span
                        key={jur}
                        className="inline-flex items-center gap-1 rounded-lg border border-blue-200 bg-blue-50 pl-2.5 pr-1.5 py-1 text-[11px] font-medium text-blue-800"
                      >
                        {jur}
                        <button
                          type="button"
                          onClick={() =>
                            handleUpdateProfile({
                              jurusan: result.profile.jurusan.filter(
                                (x) => x !== jur
                              ),
                            })
                          }
                          aria-label={`Hapus jurusan ${jur}`}
                          className="rounded p-0.5 hover:bg-blue-100 cursor-pointer"
                        >
                          <X className="h-3 w-3" />
                        </button>
                      </span>
                    ))}
                    {result.profile.jurusan.length === 0 && (
                      <span className="text-xs text-slate-500">
                        Belum terdeteksi — tambahkan di bawah
                      </span>
                    )}
                  </div>
                  <JurusanAutocomplete
                    value={jurusanAddValue}
                    options={facets.jurusan}
                    placeholder="+ Tambah jurusan..."
                    onChange={(val) => {
                      if (
                        val &&
                        !result.profile.jurusan.some(
                          (x) => x.toLowerCase() === val.toLowerCase()
                        )
                      ) {
                        handleUpdateProfile({
                          jurusan: [...result.profile.jurusan, val],
                        });
                      }
                      setJurusanAddValue("");
                    }}
                  />
                </div>

                {/* Domisili & Skills */}
                <div className="space-y-2">
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                    Domisili / Preferensi Kota
                  </label>
                  <SearchableSelect
                    value={result.profile.kota}
                    options={facets.allKota}
                    onChange={handleKotaChange}
                    placeholder="Semua Kota / Tidak spesifik"
                    searchPlaceholder="Cari kota/kabupaten..."
                    icon={<MapPin className="h-3.5 w-3.5" />}
                  />
                  {result.profile.skills.length > 0 && (
                    <div className="pt-1 flex flex-wrap gap-1">
                      {result.profile.skills.map((skill) => (
                        <span
                          key={skill}
                          className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[10px] font-medium text-slate-700"
                        >
                          {skill}
                          <button
                            type="button"
                            onClick={() =>
                              handleUpdateProfile({
                                skills: result.profile.skills.filter(
                                  (s) => s !== skill
                                ),
                              })
                            }
                            aria-label={`Hapus skill ${skill}`}
                            className="text-slate-400 hover:text-slate-700 cursor-pointer"
                          >
                            <X className="h-2.5 w-2.5" />
                          </button>
                        </span>
                      ))}
                    </div>
                  )}
                </div>
              </div>

              {/* Preference Filter Strip */}
              <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-100 pt-3.5">
                <div className="flex flex-wrap items-center gap-2">
                  <span className="text-[11px] font-medium text-slate-500">
                    Lokasi:
                  </span>
                  {(
                    [
                      { value: "prefer", label: "Utamakan Domisili" },
                      { value: "strict", label: "Hanya Domisili" },
                      { value: "all", label: "Seluruh Indonesia" },
                    ] as { value: LocationMatchMode; label: string }[]
                  ).map((opt) => (
                    <button
                      key={opt.value}
                      type="button"
                      disabled={
                        opt.value === "strict" &&
                        !result.profile.kota &&
                        !result.profile.provinsi
                      }
                      onClick={() =>
                        handleUpdatePreferences({ locationMode: opt.value })
                      }
                      className={cn(
                        "rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-all disabled:opacity-40 cursor-pointer",
                        preferences.locationMode === opt.value
                          ? "border-blue-600 bg-blue-50 text-blue-700 font-semibold"
                          : "border-slate-200 bg-white text-slate-600 hover:text-slate-900"
                      )}
                    >
                      {opt.label}
                    </button>
                  ))}
                </div>

                <div className="grid w-full sm:w-auto grid-cols-1 min-[420px]:grid-cols-2 sm:flex items-center gap-2">
                  <Select
                    value={preferences.kategori || "all"}
                    onValueChange={(val) =>
                      handleUpdatePreferences({
                        kategori: val === "all" ? "" : (val as "CPNS" | "PPPK"),
                      })
                    }
                  >
                    <SelectTrigger
                      aria-label="Filter kategori ASN"
                      className="h-9 sm:h-8 w-full sm:w-auto sm:min-w-[136px]"
                    >
                      <SelectValue placeholder="Semua Kategori" />
                    </SelectTrigger>
                    <SelectContent align="end">
                      <SelectItem value="all">Semua Kategori</SelectItem>
                      <SelectItem value="CPNS">CPNS</SelectItem>
                      <SelectItem value="PPPK">PPPK</SelectItem>
                    </SelectContent>
                  </Select>

                  <Select
                    value={preferences.sort}
                    onValueChange={(val) =>
                      handleUpdatePreferences({
                        sort: val as CVSortOption,
                      })
                    }
                  >
                    <SelectTrigger
                      aria-label="Urutkan rekomendasi"
                      className="h-9 sm:h-8 w-full sm:w-auto sm:min-w-[205px]"
                    >
                      <SelectValue placeholder="Urutkan" />
                    </SelectTrigger>
                    <SelectContent align="end">
                      <SelectItem value="score">
                        Skor Kecocokan Tertinggi
                      </SelectItem>
                      <SelectItem value="jurusan_sempit">
                        Persaingan Jurusan Tersempit
                      </SelectItem>
                      <SelectItem value="kuota_desc">
                        Kuota Terbanyak
                      </SelectItem>
                      <SelectItem value="gaji_desc">Gaji Tertinggi</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
              </div>
            </section>

            {/* Results Count */}
            <div
              ref={resultsTopRef}
              className="scroll-mt-20 flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600"
            >
              {rematching ? (
                <div className="skeleton-shimmer h-4 w-72 rounded-md" />
              ) : (
                <p className="tabular-nums">
                  Ditemukan{" "}
                  <strong className="font-semibold text-blue-700">
                    {formatNumber(result.totalMatched)}
                  </strong>{" "}
                  formasi yang memenuhi kualifikasi CV Anda (menampilkan{" "}
                  <strong className="font-semibold text-slate-900">
                    {formatNumber(
                      result.recommendations.length > 0
                        ? (page - 1) * pageSize + 1
                        : 0
                    )}
                    –
                    {formatNumber(
                      (page - 1) * pageSize + result.recommendations.length
                    )}
                  </strong>
                  ).
                </p>
              )}
            </div>

            {/* Recommendations List */}
            {rematching ? (
              <div
                className="space-y-3"
                aria-busy="true"
                aria-label="Memuat rekomendasi formasi"
              >
                {Array.from({ length: Math.min(pageSize, 5) }).map((_, idx) => (
                  <RecommendationCardSkeleton key={idx} />
                ))}
              </div>
            ) : result.recommendations.length === 0 ? (
              <div className="rounded-2xl border border-slate-200 bg-white px-6 py-14 text-center space-y-3">
                <p className="text-sm font-semibold text-slate-900">
                  Belum ada formasi yang cocok dengan kombinasi profil ini
                </p>
                <p className="mx-auto max-w-md text-xs text-slate-500">
                  Coba ubah mode lokasi menjadi{" "}
                  <strong className="text-slate-700">Seluruh Indonesia</strong>{" "}
                  atau sesuaikan jurusan &amp; jenjang pendidikan di atas.
                </p>
                {preferences.locationMode === "strict" && (
                  <Button
                    size="sm"
                    onClick={() =>
                      handleUpdatePreferences({ locationMode: "prefer" })
                    }
                  >
                    Ubah ke Utamakan Domisili
                  </Button>
                )}
              </div>
            ) : (
              <div className="space-y-3">
                {result.recommendations.map(
                  (rec: CVRecommendation, index: number) => {
                    const f = rec.formation;
                    const saved = hydrated && isBookmarked(f.id);
                    const compared = hydrated && isInCompare(f.id);
                    return (
                      <article
                        key={f.id}
                        className={cn(
                          "group overflow-hidden rounded-2xl border bg-white transition-all",
                          compared
                            ? "border-blue-500 ring-2 ring-blue-600/15 shadow-sm"
                            : "border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-slate-300 hover:shadow-sm"
                        )}
                      >
                        <div className="p-4 sm:p-5 space-y-3">
                          {/* Top Row */}
                          <div className="flex items-start justify-between gap-3">
                            <div className="flex flex-wrap items-center gap-2 min-w-0">
                              <span
                                className={cn(
                                  "inline-flex items-center gap-1 rounded-lg border px-2.5 py-1 text-xs font-semibold tabular-nums",
                                  getScoreStyle(rec.score)
                                )}
                              >
                                <span className="text-[10px] opacity-80">
                                  #{(page - 1) * pageSize + index + 1}
                                </span>
                                {rec.score}% Cocok
                              </span>

                              <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
                                <Building2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
                                <span className="truncate max-w-[220px] sm:max-w-[340px]">
                                  {f.instansi}
                                </span>
                              </span>

                              <Badge
                                variant={
                                  f.kategori === "CPNS" ? "default" : "sky"
                                }
                              >
                                {f.kategori}
                              </Badge>
                              {f.jenis_formasi !== "Umum" && (
                                <Badge variant="amber">{f.jenis_formasi}</Badge>
                              )}
                            </div>

                            <div className="flex items-center gap-1.5 shrink-0">
                              <button
                                type="button"
                                onClick={() => toggleCompare(f)}
                                className={cn(
                                  "inline-flex h-7 items-center gap-1 rounded-lg border px-2.5 text-[11px] font-medium transition-all cursor-pointer",
                                  compared
                                    ? "border-blue-600 bg-blue-600 text-white"
                                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                                )}
                              >
                                {compared ? (
                                  <>
                                    <Check className="h-3 w-3" />
                                    <span className="hidden sm:inline">
                                      Dipilih
                                    </span>
                                  </>
                                ) : (
                                  <>
                                    <Plus className="h-3 w-3" />
                                    <span className="hidden sm:inline">
                                      Bandingkan
                                    </span>
                                  </>
                                )}
                              </button>
                              <button
                                type="button"
                                onClick={() => toggleBookmark(f)}
                                aria-label={
                                  saved
                                    ? "Hapus dari tersimpan"
                                    : "Simpan formasi"
                                }
                                className={cn(
                                  "inline-flex h-7 w-7 items-center justify-center rounded-lg border transition-all cursor-pointer",
                                  saved
                                    ? "border-orange-200 bg-orange-50 text-orange-600"
                                    : "border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
                                )}
                              >
                                <Bookmark
                                  className={cn(
                                    "h-3.5 w-3.5",
                                    saved && "fill-orange-500"
                                  )}
                                />
                              </button>
                            </div>
                          </div>

                          {/* Jabatan & Unit */}
                          <div className="space-y-1.5">
                            <button
                              type="button"
                              onClick={() => setSelectedDetail(f)}
                              className="text-left focus-visible:outline-none focus-visible:underline cursor-pointer"
                            >
                              <h3 className="text-[15px] sm:text-base font-semibold text-slate-900 transition-colors group-hover:text-blue-700">
                                {f.jabatan}
                              </h3>
                            </button>

                            <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-slate-600">
                              <span className="line-clamp-1">
                                {f.unit_penempatan}
                              </span>
                              {f.is_nasional ? (
                                <Badge variant="sky">
                                  <Globe2 className="h-3 w-3" />
                                  Penempatan Nasional / Pusat
                                </Badge>
                              ) : (
                                f.kota_tag && (
                                  <Badge variant="blue">
                                    <MapPin className="h-3 w-3" />
                                    {f.kota_tag}
                                    {f.provinsi_tag
                                      ? `, ${f.provinsi_tag}`
                                      : ""}
                                  </Badge>
                                )
                              )}
                            </div>
                          </div>

                          {/* Match Reasons */}
                          <div className="flex flex-wrap items-center gap-1.5">
                            {rec.reasons.map((reason) => (
                              <span
                                key={reason}
                                className="inline-flex items-center gap-1 rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] font-medium text-slate-700"
                              >
                                <Check className="h-3 w-3 shrink-0 text-blue-600" />
                                {reason}
                              </span>
                            ))}
                          </div>
                        </div>

                        {/* Compact Footer Strip */}
                        <div className="grid grid-cols-1 sm:grid-cols-4 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80 border-t border-slate-100 bg-slate-50/75 text-xs">
                          <div className="px-4 py-2.5 flex items-center justify-between sm:justify-start gap-2">
                            <span className="flex items-center gap-1.5 text-slate-500 sm:hidden">
                              Gaji
                            </span>
                            <span className="flex items-center gap-1.5">
                              <Wallet className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                              <span className="font-semibold text-slate-900 tabular-nums">
                                {formatSalaryRange(f.gaji_min, f.gaji_max)}
                              </span>
                            </span>
                          </div>

                          <div className="px-4 py-2.5 flex items-center justify-between sm:justify-start gap-2 tabular-nums">
                            <span className="text-slate-500 sm:hidden">
                              Kuota &amp; Pelamar
                            </span>
                            <span className="flex items-center gap-1.5">
                              <Users className="h-3.5 w-3.5 text-slate-400 shrink-0" />
                              <span className="font-semibold text-slate-900">
                                {formatNumber(f.kuota)}
                              </span>
                              <span className="text-[11px] text-slate-500">
                                /{" "}
                                {f.jumlah_pelamar !== null
                                  ? `${formatNumber(f.jumlah_pelamar)} pelamar`
                                  : "pelamar belum rilis"}
                              </span>
                            </span>
                          </div>

                          <div className="px-4 py-2.5 flex items-center justify-between sm:justify-start gap-1.5">
                            <span className="text-slate-500 sm:hidden">
                              Lingkup Jurusan
                            </span>
                            {f.jurusan[0] === "Semua Jurusan" ||
                            f.jurusan[0] === "Sesuai Kualifikasi Jabatan" ? (
                              <span className="text-[11px] text-slate-500">
                                Jurusan umum
                              </span>
                            ) : (
                              <span
                                className={cn(
                                  "inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-medium tabular-nums",
                                  f.jurusan.length <= 3
                                    ? "border-blue-200 bg-blue-50 text-blue-700"
                                    : f.jurusan.length <= 8
                                      ? "border-slate-200 bg-white text-slate-700"
                                      : "border-amber-200 bg-amber-50 text-amber-800"
                                )}
                              >
                                {f.jurusan.length <= 3
                                  ? `Spesifik (${f.jurusan.length} jurusan)`
                                  : `${f.jurusan.length} jurusan pesaing`}
                              </span>
                            )}
                          </div>

                          <div className="flex px-4 py-2.5 items-center justify-end">
                            <button
                              type="button"
                              onClick={() => setSelectedDetail(f)}
                              className="text-[11px] font-semibold text-blue-600 hover:text-blue-700 cursor-pointer"
                            >
                              Lihat detail &amp; syarat →
                            </button>
                          </div>
                        </div>
                      </article>
                    );
                  }
                )}

                <PaginationBar
                  page={page}
                  pageSize={pageSize}
                  totalItems={result.totalMatched}
                  onPageChange={handlePageChange}
                  onPageSizeChange={handlePageSizeChange}
                  disabled={rematching}
                />
              </div>
            )}
          </div>
        )}
      </main>

      <FormationDetailDialog
        formation={selectedDetail}
        onClose={() => setSelectedDetail(null)}
      />
    </div>
  );
}
