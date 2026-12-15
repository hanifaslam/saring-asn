"use client";

import React, { useCallback, useEffect, useMemo, useRef, useState } from "react";
import Link from "next/link";
import { useRouter, useSearchParams } from "next/navigation";
import {
  ArrowDownUp,
  Check,
  FileText,
  Link2,
  RotateCcw,
  Search,
  SlidersHorizontal,
  X,
} from "lucide-react";
import {
  DEFAULT_FILTERS,
  type FilterFacets,
  type Formation,
  type FormationFilters,
  type FormationsResponse,
  type SortOption,
} from "@/types/formation";
import {
  cn,
  countActiveFilters,
  filtersToSearchParams,
  formatNumber,
  formatRupiahCompact,
  searchParamsToFilters,
} from "@/lib/utils";
import { useAppState } from "@/context/app-state";
import { Navbar } from "@/components/navbar";
import { FilterPanel } from "@/components/filter-panel";
import { FormationCard } from "@/components/formation-card";
import { FormationDetailDialog } from "@/components/formation-detail-dialog";
import { JurusanAutocomplete } from "@/components/jurusan-autocomplete";
import { PaginationBar } from "@/components/pagination-bar";
import { FormationCardSkeleton } from "@/components/skeletons";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";

interface FormationsExplorerProps {
  initialResponse: FormationsResponse;
  facets: FilterFacets;
}

const SORT_OPTIONS: { value: SortOption; label: string; desc: string }[] = [
  {
    value: "relevansi",
    label: "Paling Relevan",
    desc: "Prioritaskan kecocokan kota & jurusan",
  },
  {
    value: "gaji_desc",
    label: "Gaji Tertinggi",
    desc: "Urutkan dari estimasi gaji maksimum terbesar",
  },
  {
    value: "kuota_desc",
    label: "Kuota Terbanyak",
    desc: "Urutkan dari jumlah kebutuhan terbanyak",
  },
  {
    value: "jurusan_sempit",
    label: "Persaingan Jurusan Tersempit",
    desc: "Formasi dengan jumlah jurusan pesaing paling sedikit",
  },
  {
    value: "rasio_asc",
    label: "Rasio Persaingan Terendah",
    desc: "Peluang terbesar tampil paling atas (bila data pelamar rilis)",
  },
];

const QUICK_PRESETS: { label: string; patch: Partial<FormationFilters> }[] = [
  {
    label: "IT · Kota Semarang",
    patch: {
      jurusan: "Teknik Informatika",
      provinsi: "Jawa Tengah",
      kota: "Kota Semarang",
      include_nasional: false,
    },
  },
  {
    label: "Gaji ≥ 10 jt",
    patch: {
      gaji_min: 10_000_000,
      sort: "gaji_desc",
    },
  },
  {
    label: "Lulusan SMA / SMK",
    patch: {
      jenjang: "SMA",
    },
  },
  {
    label: "Formasi Cumlaude",
    patch: {
      jenis_formasi: "Cumlaude",
    },
  },
];

export function FormationsExplorer({
  initialResponse,
  facets,
}: FormationsExplorerProps) {
  const router = useRouter();
  const searchParams = useSearchParams();
  const { showToast } = useAppState();

  const filters = useMemo(
    () => searchParamsToFilters(new URLSearchParams(searchParams.toString())),
    [searchParams]
  );

  const [draftKeyword, setDraftKeyword] = useState<string | null>(null);
  const keywordInput = draftKeyword ?? filters.q;
  const [response, setResponse] = useState<FormationsResponse>(initialResponse);
  const [loading, setLoading] = useState(false);
  const [selectedDetail, setSelectedDetail] = useState<Formation | null>(null);
  const [mobileFilterOpen, setMobileFilterOpen] = useState(false);
  const [mobileSortOpen, setMobileSortOpen] = useState(false);
  const [copiedLink, setCopiedLink] = useState(false);
  const isFirstRender = useRef(true);
  const abortRef = useRef<AbortController | null>(null);

  const updateFilters = useCallback(
    (patch: Partial<FormationFilters>) => {
      const merged: FormationFilters = {
        ...filters,
        ...patch,
        page: patch.page !== undefined ? patch.page : 1,
      };
      const params = filtersToSearchParams(merged);
      const qs = params.toString();
      router.replace(qs ? `/?${qs}` : "/", { scroll: false });
    },
    [filters, router]
  );

  const resetAllFilters = useCallback(() => {
    setDraftKeyword(null);
    router.replace("/", { scroll: false });
  }, [router]);

  useEffect(() => {
    if (draftKeyword === null) return;
    if (draftKeyword.trim() === filters.q.trim()) return;
    const timer = setTimeout(() => {
      updateFilters({ q: draftKeyword.trim() });
      setDraftKeyword(null);
    }, 280);
    return () => clearTimeout(timer);
  }, [draftKeyword, filters.q, updateFilters]);

  useEffect(() => {
    const qs = searchParams.toString();
    if (isFirstRender.current) {
      isFirstRender.current = false;
      if (!qs) return;
    }

    abortRef.current?.abort();
    const controller = new AbortController();
    abortRef.current = controller;

    async function fetchFiltered() {
      const startedAt = Date.now();
      setLoading(true);
      try {
        const res = await fetch(`/api/formations${qs ? `?${qs}` : ""}`, {
          signal: controller.signal,
        });
        if (!res.ok) throw new Error("Gagal memuat data");
        const json = (await res.json()) as FormationsResponse;

        // Keep skeleton visible briefly so filter/pagination changes feel smooth instead of flashing
        const elapsed = Date.now() - startedAt;
        if (elapsed < 180) {
          await new Promise((resolve) => setTimeout(resolve, 180 - elapsed));
        }

        if (!controller.signal.aborted) {
          setResponse(json);
        }
      } catch (err) {
        if ((err as Error).name !== "AbortError") {
          showToast("Gagal memuat daftar formasi. Coba lagi.", "warning");
        }
      } finally {
        if (!controller.signal.aborted) {
          setLoading(false);
        }
      }
    }

    fetchFiltered();
    return () => controller.abort();
  }, [searchParams, showToast]);

  const activeFilterCount = countActiveFilters(filters);
  const hasAnyCriteria = activeFilterCount > 0 || filters.q.trim().length > 0;

  const handleCopyShareLink = async () => {
    try {
      await navigator.clipboard.writeText(window.location.href);
      setCopiedLink(true);
      showToast("Tautan filter berhasil disalin", "success");
      setTimeout(() => setCopiedLink(false), 2000);
    } catch {
      showToast("Gagal menyalin tautan", "warning");
    }
  };

  const activeChips: { key: string; label: string; onRemove: () => void }[] = [];
  if (filters.kategori) {
    activeChips.push({
      key: "kategori",
      label: filters.kategori,
      onRemove: () => updateFilters({ kategori: "" }),
    });
  }
  if (filters.jenjang) {
    activeChips.push({
      key: "jenjang",
      label: `Jenjang: ${filters.jenjang}`,
      onRemove: () => updateFilters({ jenjang: "" }),
    });
  }
  if (filters.jurusan) {
    activeChips.push({
      key: "jurusan",
      label: `Jurusan: ${filters.jurusan}`,
      onRemove: () => updateFilters({ jurusan: "" }),
    });
  }
  if (filters.provinsi) {
    activeChips.push({
      key: "provinsi",
      label: filters.provinsi,
      onRemove: () => updateFilters({ provinsi: "", kota: "" }),
    });
  }
  if (filters.kota) {
    activeChips.push({
      key: "kota",
      label: filters.kota,
      onRemove: () => updateFilters({ kota: "" }),
    });
  }
  if (!filters.include_nasional) {
    activeChips.push({
      key: "nasional",
      label: "Tanpa Penempatan Nasional",
      onRemove: () => updateFilters({ include_nasional: true }),
    });
  }
  if (filters.instansi) {
    activeChips.push({
      key: "instansi",
      label: filters.instansi,
      onRemove: () => updateFilters({ instansi: "" }),
    });
  }
  if (filters.jenis_formasi) {
    activeChips.push({
      key: "jenis",
      label: `Formasi ${filters.jenis_formasi}`,
      onRemove: () => updateFilters({ jenis_formasi: "" }),
    });
  }
  if (filters.gaji_min > 0) {
    activeChips.push({
      key: "gaji",
      label: `Gaji ≥ ${formatRupiahCompact(filters.gaji_min)}`,
      onRemove: () => updateFilters({ gaji_min: 0 }),
    });
  }

  const currentSortLabel =
    SORT_OPTIONS.find((s) => s.value === filters.sort)?.label ??
    "Paling Relevan";

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar lastUpdated={response.lastUpdated} />

      <main className="mx-auto w-full max-w-7xl flex-1 px-4 sm:px-6 pt-6 pb-44 sm:pb-32">
        {/* Clean Editorial Intro */}
        <section className="mb-6 flex flex-col gap-4 border-b border-slate-200 pb-6">
          <div className="flex flex-col md:flex-row md:items-end justify-between gap-3">
            <div className="space-y-1">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                Eksplorasi Formasi ASN 2026
              </h1>
              <p className="max-w-2xl text-xs sm:text-sm leading-relaxed text-slate-600">
                Cari dan bandingkan formasi CPNS &amp; PPPK 2026 berdasarkan
                jurusan, rentang gaji, kuota, serta lokasi kota/kabupaten.
              </p>
            </div>

            <div className="hidden md:flex items-center gap-2 shrink-0">
              <Button variant="warm" size="sm" asChild>
                <Link href="/rekomendasi">
                  <FileText className="h-3.5 w-3.5" />
                  Rekomendasi dari CV
                </Link>
              </Button>
              <Button
                variant="outline"
                size="sm"
                onClick={handleCopyShareLink}
                className="text-xs"
              >
                {copiedLink ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-blue-600" />
                    Tersalin
                  </>
                ) : (
                  <>
                    <Link2 className="h-3.5 w-3.5" />
                    Salin Link Filter
                  </>
                )}
              </Button>
            </div>
          </div>

          {/* Mobile Primary Search Bar: Jurusan + Filter & Sort triggers */}
          <div className="flex flex-col gap-2.5 lg:hidden">
            <JurusanAutocomplete
              size="lg"
              value={filters.jurusan}
              options={facets.jurusan}
              onChange={(val) => updateFilters({ jurusan: val })}
              placeholder="Cari jurusan Anda (mis. Teknik Informatika)..."
            />

            <div className="grid grid-cols-2 gap-2">
              <Button
                variant="outline"
                onClick={() => setMobileFilterOpen(true)}
                className="h-10 justify-center text-xs font-semibold"
              >
                <SlidersHorizontal className="h-3.5 w-3.5 text-blue-600" />
                <span>Filter</span>
                {activeFilterCount > 0 && (
                  <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-semibold text-white tabular-nums">
                    {activeFilterCount}
                  </span>
                )}
              </Button>

              <Button
                variant="outline"
                onClick={() => setMobileSortOpen(true)}
                className="h-10 justify-center text-xs font-semibold"
              >
                <ArrowDownUp className="h-3.5 w-3.5 text-slate-500" />
                <span className="truncate">{currentSortLabel}</span>
              </Button>
            </div>
          </div>

          {/* Quick Presets — wraps neatly on mobile with zero mid-word clipping */}
          {!hasAnyCriteria && (
            <div className="flex flex-wrap items-center gap-1.5 sm:gap-2">
              <span className="shrink-0 text-[11px] font-medium text-slate-500 mr-0.5">
                Filter cepat:
              </span>
              {QUICK_PRESETS.map((preset) => (
                <button
                  key={preset.label}
                  type="button"
                  onClick={() =>
                    updateFilters({ ...DEFAULT_FILTERS, ...preset.patch })
                  }
                  className="rounded-full border border-slate-200 bg-white px-3 py-1 text-[11px] font-medium text-slate-700 transition-colors hover:border-blue-300 hover:bg-blue-50 hover:text-blue-700 cursor-pointer"
                >
                  {preset.label}
                </button>
              ))}
            </div>
          )}
        </section>

        {/* Main 2-Column Workspace */}
        <div className="flex flex-col lg:flex-row items-start gap-7">
          {/* Desktop Sticky Left Filter Sidebar */}
          <aside
            aria-label="Panel filter formasi"
            className="hidden lg:block w-[296px] xl:w-[312px] shrink-0 sticky top-20 max-h-[calc(100vh-6rem)] overflow-y-auto rounded-2xl border border-slate-200 bg-white p-5 shadow-[0_1px_2px_rgba(15,23,42,0.03)]"
          >
            <FilterPanel
              filters={filters}
              facets={facets}
              onUpdate={updateFilters}
              onReset={resetAllFilters}
            />
          </aside>

          {/* Right Results Column */}
          <section className="flex-1 min-w-0 w-full space-y-4">
            {/* Search + Sort Toolbar */}
            <div className="flex flex-col sm:flex-row items-stretch sm:items-center justify-between gap-3">
              <div className="relative flex-1">
                <Search className="pointer-events-none absolute left-3.5 top-1/2 -translate-y-1/2 h-4 w-4 text-slate-400" />
                <input
                  type="text"
                  value={keywordInput}
                  onChange={(e) => setDraftKeyword(e.target.value)}
                  placeholder="Cari jabatan, unit kerja, UPT, atau instansi..."
                  aria-label="Cari jabatan, unit kerja, atau instansi"
                  className="h-10 w-full rounded-xl border border-slate-200 bg-white pl-10 pr-9 text-sm text-slate-900 placeholder:text-slate-400 shadow-xs transition-all focus:border-blue-500 focus:outline-none focus:ring-2 focus:ring-blue-600/15"
                />
                {keywordInput && (
                  <button
                    type="button"
                    onClick={() => {
                      setDraftKeyword(null);
                      updateFilters({ q: "" });
                    }}
                    aria-label="Hapus pencarian"
                    className="absolute right-2.5 top-1/2 -translate-y-1/2 rounded-md p-1 text-slate-400 hover:bg-slate-100 hover:text-slate-700 cursor-pointer"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>

              {/* Desktop Sort Dropdown (shadcn Select) */}
              <div className="hidden lg:flex items-center gap-2 shrink-0">
                <span className="text-xs text-slate-500 whitespace-nowrap">
                  Urutkan:
                </span>
                <Select
                  value={filters.sort}
                  onValueChange={(val) =>
                    updateFilters({ sort: val as SortOption })
                  }
                >
                  <SelectTrigger
                    aria-label="Urutkan formasi"
                    className="h-10 min-w-[185px]"
                  >
                    <SelectValue placeholder="Urutkan" />
                  </SelectTrigger>
                  <SelectContent align="end">
                    {SORT_OPTIONS.map((opt) => (
                      <SelectItem key={opt.value} value={opt.value}>
                        {opt.label}
                      </SelectItem>
                    ))}
                  </SelectContent>
                </Select>
              </div>
            </div>

            {/* Result Meta & Active Chips */}
            <div className="flex flex-col gap-2.5">
              <div className="flex flex-wrap items-center justify-between gap-2 text-xs text-slate-600">
                {loading ? (
                  <div className="skeleton-shimmer h-4 w-48 rounded-md" />
                ) : (
                  <p className="tabular-nums">
                    Menampilkan{" "}
                    <strong className="font-semibold text-slate-900">
                      {formatNumber(response.total)}
                    </strong>{" "}
                    formasi
                    {filters.kota && (
                      <span>
                        {" "}
                        di{" "}
                        <strong className="font-semibold text-blue-700">
                          {filters.kota}
                        </strong>
                        {filters.include_nasional ? " (+ Nasional)" : ""}
                      </span>
                    )}
                  </p>
                )}

                <button
                  type="button"
                  onClick={handleCopyShareLink}
                  className="inline-flex md:hidden items-center gap-1 text-[11px] font-medium text-slate-600 hover:text-slate-900 cursor-pointer"
                >
                  {copiedLink ? (
                    <>
                      <Check className="h-3 w-3 text-blue-600" />
                      Tersalin
                    </>
                  ) : (
                    <>
                      <Link2 className="h-3 w-3" />
                      Salin Link
                    </>
                  )}
                </button>
              </div>

              {activeChips.length > 0 && (
                <div className="flex flex-wrap items-center gap-1.5">
                  {activeChips.map((chip) => (
                    <span
                      key={chip.key}
                      className="inline-flex items-center gap-1.5 rounded-full border border-blue-200 bg-blue-50 pl-2.5 pr-1.5 py-1 text-[11px] font-medium text-blue-800"
                    >
                      <span className="max-w-[200px] truncate">{chip.label}</span>
                      <button
                        type="button"
                        onClick={chip.onRemove}
                        aria-label={`Hapus filter ${chip.label}`}
                        className="rounded-full p-0.5 text-blue-600/70 hover:bg-blue-100 hover:text-blue-900 cursor-pointer"
                      >
                        <X className="h-3 w-3" />
                      </button>
                    </span>
                  ))}

                  <button
                    type="button"
                    onClick={resetAllFilters}
                    className="inline-flex items-center gap-1 rounded-full px-2.5 py-1 text-[11px] font-medium text-slate-500 hover:bg-slate-200/70 hover:text-slate-900 cursor-pointer"
                  >
                    <RotateCcw className="h-3 w-3" />
                    Reset semua
                  </button>
                </div>
              )}
            </div>

            {/* Cards List */}
            {loading ? (
              <div
                className="space-y-3"
                aria-busy="true"
                aria-label="Memuat daftar formasi"
              >
                {Array.from({ length: Math.min(filters.limit, 6) }).map(
                  (_, idx) => (
                    <FormationCardSkeleton key={idx} />
                  )
                )}
              </div>
            ) : response.data.length === 0 ? (
              <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center">
                <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200 bg-slate-50 text-slate-400">
                  <Search className="h-5 w-5" />
                </div>
                <h3 className="text-base font-semibold text-slate-900">
                  Tidak ada formasi yang cocok
                </h3>
                <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-500">
                  Coba longgarkan filter gaji minimum, aktifkan toggle{" "}
                  <strong className="text-slate-700">Penempatan Nasional</strong>
                  , atau gunakan filter tingkat Provinsi.
                </p>
                <div className="mt-5 flex flex-wrap items-center justify-center gap-2">
                  {!filters.include_nasional && (
                    <Button
                      variant="outline"
                      size="sm"
                      onClick={() => updateFilters({ include_nasional: true })}
                    >
                      Sertakan Penempatan Nasional
                    </Button>
                  )}
                  <Button size="sm" onClick={resetAllFilters}>
                    <RotateCcw className="h-3.5 w-3.5" />
                    Reset Semua Filter
                  </Button>
                </div>
              </div>
            ) : (
              <div className="space-y-3">
                {response.data.map((formation) => (
                  <FormationCard
                    key={formation.id}
                    formation={formation}
                    onSelectDetail={setSelectedDetail}
                  />
                ))}
              </div>
            )}

            {/* Pagination */}
            {response.total > 0 && !loading && (
              <PaginationBar
                page={response.page}
                pageSize={filters.limit}
                totalItems={response.total}
                onPageChange={(nextPage) => {
                  updateFilters({ page: nextPage });
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
                onPageSizeChange={(nextSize) => {
                  updateFilters({ limit: nextSize, page: 1 });
                  window.scrollTo({ top: 0, behavior: "smooth" });
                }}
              />
            )}
          </section>
        </div>
      </main>

      {/* Mobile Filter Bottom Sheet */}
      <Sheet open={mobileFilterOpen} onOpenChange={setMobileFilterOpen}>
        <SheetContent side="bottom" className="p-0">
          <SheetHeader>
            <div className="flex items-center justify-between">
              <SheetTitle>Filter Formasi</SheetTitle>
              {activeFilterCount > 0 && (
                <button
                  type="button"
                  onClick={resetAllFilters}
                  className="text-xs font-semibold text-blue-600 cursor-pointer"
                >
                  Reset ({activeFilterCount})
                </button>
              )}
            </div>
            <SheetDescription>
              Saring berdasarkan pendidikan, kota/UPT, instansi, dan gaji.
            </SheetDescription>
          </SheetHeader>
          <div className="flex-1 overflow-y-auto px-5 py-4">
            <FilterPanel
              filters={filters}
              facets={facets}
              onUpdate={updateFilters}
              onReset={resetAllFilters}
              hideHeader
            />
          </div>
          <div className="border-t border-slate-200 bg-white px-5 py-3.5">
            <Button
              className="w-full"
              onClick={() => setMobileFilterOpen(false)}
            >
              Tampilkan {formatNumber(response.total)} Formasi
            </Button>
          </div>
        </SheetContent>
      </Sheet>

      {/* Mobile Sort Bottom Sheet */}
      <Sheet open={mobileSortOpen} onOpenChange={setMobileSortOpen}>
        <SheetContent side="bottom" className="p-0">
          <SheetHeader>
            <SheetTitle>Urutkan Formasi</SheetTitle>
            <SheetDescription>
              Pilih urutan daftar formasi yang sesuai strategi Anda.
            </SheetDescription>
          </SheetHeader>
          <div className="space-y-1.5 px-5 py-4">
            {SORT_OPTIONS.map((opt) => {
              const active = filters.sort === opt.value;
              return (
                <button
                  key={opt.value}
                  type="button"
                  onClick={() => {
                    updateFilters({ sort: opt.value });
                    setMobileSortOpen(false);
                  }}
                  className={cn(
                    "flex w-full items-center justify-between rounded-xl border px-4 py-3 text-left transition-colors cursor-pointer",
                    active
                      ? "border-blue-600 bg-blue-50"
                      : "border-slate-200 bg-white hover:border-slate-300"
                  )}
                >
                  <div>
                    <p
                      className={cn(
                        "text-sm font-semibold",
                        active ? "text-blue-700" : "text-slate-900"
                      )}
                    >
                      {opt.label}
                    </p>
                    <p className="text-xs text-slate-500">{opt.desc}</p>
                  </div>
                  {active && <Check className="h-4 w-4 text-blue-600" />}
                </button>
              );
            })}
          </div>
        </SheetContent>
      </Sheet>

      <FormationDetailDialog
        formation={selectedDetail}
        onClose={() => setSelectedDetail(null)}
      />
    </div>
  );
}
