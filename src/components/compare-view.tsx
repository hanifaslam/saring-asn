"use client";

import React, { useEffect, useMemo, useState } from "react";
import Link from "next/link";
import { useSearchParams } from "next/navigation";
import {
  ArrowLeft,
  Bookmark,
  Check,
  GitCompareArrows,
  Globe2,
  Link2,
  MapPin,
  Plus,
  Trash2,
  X,
} from "lucide-react";
import { MAX_COMPARE_ITEMS, useAppState } from "@/context/app-state";
import type { Formation } from "@/types/formation";
import { Navbar } from "@/components/navbar";
import { CompareTableSkeleton } from "@/components/skeletons";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  cn,
  formatNumber,
  formatRatio,
  formatRupiah,
  formatSalaryRange,
  getCompetitionInfo,
} from "@/lib/utils";

interface CompareViewProps {
  lastUpdated: string;
}

export function CompareView({ lastUpdated }: CompareViewProps) {
  const searchParams = useSearchParams();
  const {
    compareList,
    bookmarks,
    hydrated,
    removeFromCompare,
    clearCompare,
    addToCompare,
    replaceCompareList,
    isBookmarked,
    toggleBookmark,
    showToast,
  } = useAppState();

  const [sharedState, setSharedState] = useState<{
    key: string;
    items: Formation[];
  } | null>(null);
  const [loadingShared, setLoadingShared] = useState(false);
  const [copied, setCopied] = useState(false);

  const idsParam = searchParams.get("ids");

  useEffect(() => {
    if (!idsParam) return;

    let cancelled = false;
    async function loadShared() {
      setLoadingShared(true);
      try {
        const res = await fetch(
          `/api/formations?ids=${encodeURIComponent(idsParam!)}`
        );
        if (!res.ok) return;
        const json = (await res.json()) as { data: Formation[] };
        if (!cancelled && json.data?.length) {
          setSharedState({
            key: idsParam!,
            items: json.data.slice(0, MAX_COMPARE_ITEMS),
          });
        }
      } finally {
        if (!cancelled) setLoadingShared(false);
      }
    }

    loadShared();
    return () => {
      cancelled = true;
    };
  }, [idsParam]);

  const sharedItems =
    idsParam && sharedState?.key === idsParam ? sharedState.items : null;
  const items = sharedItems ?? compareList;

  const bestMetrics = useMemo(() => {
    if (items.length < 2) {
      return { maxGaji: null, maxKuota: null, minRasio: null };
    }

    const validGaji = items.map((i) => i.gaji_max).filter((g) => g > 0);
    const maxGaji = validGaji.length >= 2 ? Math.max(...validGaji) : null;
    const maxKuota = Math.max(...items.map((i) => i.kuota));
    const validRatios = items
      .map((i) => i.rasio_persaingan)
      .filter((r): r is number => r !== null);
    const minRasio =
      validRatios.length >= 2 ? Math.min(...validRatios) : null;

    const gajiAllSame =
      maxGaji !== null && validGaji.every((g) => g === maxGaji);
    const kuotaAllSame = items.every((i) => i.kuota === maxKuota);
    const rasioAllSame =
      minRasio !== null && validRatios.every((r) => r === minRasio);

    return {
      maxGaji: gajiAllSame ? null : maxGaji,
      maxKuota: kuotaAllSame ? null : maxKuota,
      minRasio: rasioAllSame ? null : minRasio,
    };
  }, [items]);

  const quickAddCandidates = useMemo(() => {
    const existingIds = new Set(items.map((i) => i.id));
    return bookmarks.filter((b) => !existingIds.has(b.id));
  }, [bookmarks, items]);

  const handleCopyShareLink = async () => {
    if (!items.length) return;
    const ids = items.map((i) => i.id).join(",");
    const url = `${window.location.origin}/compare?ids=${encodeURIComponent(ids)}`;
    try {
      await navigator.clipboard.writeText(url);
      setCopied(true);
      showToast("Link perbandingan berhasil disalin", "success");
      setTimeout(() => setCopied(false), 2000);
    } catch {
      showToast("Gagal menyalin link", "warning");
    }
  };

  return (
    <div className="min-h-screen flex flex-col">
      <Navbar lastUpdated={lastUpdated} />

      <main className="mx-auto w-full max-w-6xl flex-1 px-4 sm:px-6 pt-6 pb-20">
        {/* Top Bar */}
        <div className="mb-6 flex flex-col sm:flex-row sm:items-center justify-between gap-4 border-b border-slate-200 pb-5">
          <div className="space-y-1">
            <Link
              href="/"
              className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-500 transition-colors hover:text-slate-900"
            >
              <ArrowLeft className="h-3.5 w-3.5" />
              Kembali ke Pencarian
            </Link>
            <div className="flex items-center gap-2.5 pt-1">
              <h1 className="text-xl sm:text-2xl font-bold tracking-tight text-slate-900">
                Bandingkan Formasi
              </h1>
              <span className="rounded-full border border-slate-200 bg-white px-2.5 py-0.5 text-xs font-semibold text-slate-700 tabular-nums">
                {items.length} / {MAX_COMPARE_ITEMS}
              </span>
            </div>
            <p className="text-xs sm:text-sm text-slate-600">
              Nilai terbaik pada gaji tertinggi, kuota terbanyak, dan rasio
              persaingan terendah otomatis disorot biru.
            </p>
          </div>

          {items.length > 0 && (
            <div className="flex flex-wrap items-center gap-2">
              {sharedItems && (
                <Button
                  variant="secondary"
                  size="sm"
                  onClick={() => {
                    replaceCompareList(sharedItems);
                    setSharedState(null);
                    showToast("Disimpan ke daftar perbandingan lokal", "success");
                  }}
                >
                  Simpan ke Compare Lokal
                </Button>
              )}
              <Button variant="outline" size="sm" onClick={handleCopyShareLink}>
                {copied ? (
                  <>
                    <Check className="h-3.5 w-3.5 text-blue-600" />
                    Tersalin
                  </>
                ) : (
                  <>
                    <Link2 className="h-3.5 w-3.5" />
                    Bagikan Perbandingan
                  </>
                )}
              </Button>
              {!sharedItems && (
                <Button
                  variant="ghost"
                  size="sm"
                  onClick={clearCompare}
                  className="text-slate-500 hover:text-rose-600 hover:bg-rose-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  Bersihkan
                </Button>
              )}
            </div>
          )}
        </div>

        {/* Loading or Empty State */}
        {!hydrated || loadingShared ? (
          <CompareTableSkeleton />
        ) : items.length === 0 ? (
          <div className="flex flex-col items-center justify-center rounded-2xl border border-slate-200 bg-white px-6 py-16 text-center">
            <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-blue-200 bg-blue-50 text-blue-600">
              <GitCompareArrows className="h-5 w-5" />
            </div>
            <h2 className="text-base font-semibold text-slate-900">
              Belum ada formasi yang dibandingkan
            </h2>
            <p className="mt-1.5 max-w-md text-xs leading-relaxed text-slate-500">
              Pilih 2 hingga 3 formasi dari halaman pencarian atau daftar
              Tersimpan untuk melihat perbandingan gaji, kuota, dan lokasi
              secara berdampingan.
            </p>
            <div className="mt-5 flex flex-wrap justify-center gap-2">
              <Button asChild>
                <Link href="/">Cari Formasi Sekarang</Link>
              </Button>
            </div>
          </div>
        ) : (
          <div className="space-y-6">
            {items.length === 1 && (
              <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-xl border border-amber-200 bg-amber-50 px-4 py-3 text-xs text-amber-900">
                <span>
                  Baru 1 formasi terpilih. Tambahkan 1–2 formasi lagi agar
                  sorotan nilai terbaik aktif secara otomatis.
                </span>
                <Button asChild size="sm" variant="outline">
                  <Link href="/">+ Tambah Formasi</Link>
                </Button>
              </div>
            )}

            {/* Mobile-First Stacked Comparison View (< md) — Zero horizontal clipping */}
            <div className="md:hidden space-y-4">
              {/* Selected Formations Overview */}
              <div className="space-y-2.5">
                {items.map((item, idx) => {
                  const saved = isBookmarked(item.id);
                  return (
                    <div
                      key={item.id}
                      className="rounded-2xl border border-slate-200 bg-white p-4 shadow-xs"
                    >
                      <div className="flex items-start justify-between gap-2">
                        <div className="flex flex-wrap items-center gap-1.5">
                          <span className="inline-flex h-5 items-center rounded-md bg-slate-900 px-2 text-[10px] font-semibold text-white">
                            Formasi {idx + 1}
                          </span>
                          <Badge
                            variant={
                              item.kategori === "CPNS" ? "default" : "sky"
                            }
                          >
                            {item.kategori}
                          </Badge>
                          {item.jenis_formasi !== "Umum" && (
                            <Badge variant="amber">{item.jenis_formasi}</Badge>
                          )}
                        </div>
                        <div className="flex items-center gap-1 shrink-0">
                          <button
                            type="button"
                            onClick={() => toggleBookmark(item)}
                            aria-label="Simpan formasi"
                            className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                          >
                            <Bookmark
                              className={cn(
                                "h-3.5 w-3.5",
                                saved && "fill-orange-500 text-orange-500"
                              )}
                            />
                          </button>
                          {!sharedItems && (
                            <button
                              type="button"
                              onClick={() => removeFromCompare(item.id)}
                              aria-label={`Hapus ${item.jabatan}`}
                              className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                            >
                              <X className="h-3.5 w-3.5" />
                            </button>
                          )}
                        </div>
                      </div>
                      <h2 className="mt-2 text-sm font-semibold leading-snug text-slate-900">
                        {item.jabatan}
                      </h2>
                      <p className="mt-0.5 text-xs text-slate-500">
                        {item.instansi}
                      </p>
                    </div>
                  );
                })}
              </div>

              {/* Parameter: Rentang Gaji */}
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                <div className="border-b border-slate-100 bg-slate-50 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Rentang Gaji
                </div>
                <div className="divide-y divide-slate-100">
                  {items.map((item, idx) => {
                    const isBest =
                      bestMetrics.maxGaji !== null &&
                      item.gaji_max === bestMetrics.maxGaji;
                    return (
                      <div
                        key={item.id}
                        className={cn(
                          "px-4 py-3 space-y-1 tabular-nums",
                          isBest && "bg-blue-50/70"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="text-[11px] font-semibold text-slate-500">
                            Formasi {idx + 1} · {item.instansi}
                          </span>
                          {isBest && (
                            <span className="shrink-0 rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                              Tertinggi
                            </span>
                          )}
                        </div>
                        <p
                          className={cn(
                            "text-sm font-semibold",
                            isBest ? "text-blue-700" : "text-slate-900"
                          )}
                        >
                          {formatSalaryRange(item.gaji_min, item.gaji_max)}
                        </p>
                        <p className="text-[11px] text-slate-500">
                          {item.gaji_min > 0 || item.gaji_max > 0
                            ? `${formatRupiah(item.gaji_min)} – ${formatRupiah(item.gaji_max)}`
                            : "Data gaji belum tercantum"}
                        </p>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Parameter: Kuota & Pelamar */}
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                <div className="border-b border-slate-100 bg-slate-50 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Kuota &amp; Rasio Persaingan
                </div>
                <div className="divide-y divide-slate-100">
                  {items.map((item, idx) => {
                    const comp = getCompetitionInfo(item.rasio_persaingan);
                    const isBestKuota =
                      bestMetrics.maxKuota !== null &&
                      item.kuota === bestMetrics.maxKuota;
                    const isBestRasio =
                      bestMetrics.minRasio !== null &&
                      item.rasio_persaingan === bestMetrics.minRasio;
                    return (
                      <div
                        key={item.id}
                        className={cn(
                          "px-4 py-3 space-y-1.5 tabular-nums",
                          (isBestKuota || isBestRasio) && "bg-blue-50/70"
                        )}
                      >
                        <div className="flex items-center justify-between gap-2">
                          <span className="truncate text-[11px] font-semibold text-slate-500">
                            Formasi {idx + 1} · {item.jabatan}
                          </span>
                          <div className="flex items-center gap-1 shrink-0">
                            {isBestKuota && (
                              <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                                Terbanyak
                              </span>
                            )}
                            {isBestRasio && (
                              <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                                Peluang Terbaik
                              </span>
                            )}
                          </div>
                        </div>
                        <div className="flex flex-wrap items-center justify-between gap-2">
                          <span className="text-sm font-semibold text-slate-900">
                            {formatNumber(item.kuota)} formasi
                            <span className="ml-1.5 text-xs font-normal text-slate-500">
                              (
                              {item.jumlah_pelamar !== null
                                ? `${formatNumber(item.jumlah_pelamar)} pelamar`
                                : "pelamar belum rilis"}
                              )
                            </span>
                          </span>
                          <span
                            className={cn(
                              "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium",
                              comp.badgeClass
                            )}
                          >
                            <span
                              className={cn(
                                "h-1.5 w-1.5 rounded-full",
                                comp.dotClass
                              )}
                            />
                            {formatRatio(item.rasio_persaingan)}
                          </span>
                        </div>
                      </div>
                    );
                  })}
                </div>
              </div>

              {/* Parameter: Lokasi & Unit Penempatan */}
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                <div className="border-b border-slate-100 bg-slate-50 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Lokasi &amp; Unit Penempatan
                </div>
                <div className="divide-y divide-slate-100">
                  {items.map((item, idx) => (
                    <div key={item.id} className="px-4 py-3 space-y-1.5">
                      <span className="text-[11px] font-semibold text-slate-500">
                        Formasi {idx + 1} · {item.jabatan}
                      </span>
                      <div>
                        {item.is_nasional ? (
                          <Badge variant="sky">
                            <Globe2 className="h-3 w-3" />
                            Seluruh Indonesia / Pusat
                          </Badge>
                        ) : (
                          <Badge variant="blue">
                            <MapPin className="h-3 w-3" />
                            {item.kota_tag}
                            {item.provinsi_tag ? `, ${item.provinsi_tag}` : ""}
                          </Badge>
                        )}
                      </div>
                      <p className="text-xs leading-relaxed text-slate-700 break-words">
                        {item.unit_penempatan}
                      </p>
                    </div>
                  ))}
                </div>
              </div>

              {/* Parameter: Kualifikasi Pendidikan */}
              <div className="overflow-hidden rounded-2xl border border-slate-200 bg-white shadow-xs">
                <div className="border-b border-slate-100 bg-slate-50 px-4 py-2.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Kualifikasi Pendidikan
                </div>
                <div className="divide-y divide-slate-100">
                  {items.map((item, idx) => (
                    <div key={item.id} className="px-4 py-3 space-y-2">
                      <span className="text-[11px] font-semibold text-slate-500">
                        Formasi {idx + 1} · {item.jabatan}
                      </span>
                      <div className="flex flex-wrap gap-1">
                        {item.jenjang.map((j) => (
                          <span
                            key={j}
                            className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-800"
                          >
                            {j}
                          </span>
                        ))}
                      </div>
                      <div className="flex flex-wrap gap-1">
                        {item.jurusan.map((jur) => (
                          <span
                            key={jur}
                            className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-700"
                          >
                            {jur}
                          </span>
                        ))}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>

            {/* Desktop / Tablet Side-by-Side Comparison Table (md+) */}
            <div className="hidden md:block overflow-x-auto rounded-2xl border border-slate-200 bg-white shadow-xs">
              <table className="w-full min-w-[680px] border-separate border-spacing-0 text-left">
                <thead>
                  <tr className="border-b border-slate-200">
                    <th className="sticky left-0 z-20 w-[180px] bg-slate-50 p-4 align-top text-xs font-semibold uppercase tracking-wider text-slate-500 border-b border-r border-slate-200 shadow-[1px_0_0_0_#e2e8f0]">
                      Parameter
                    </th>
                    {items.map((item) => {
                      const saved = isBookmarked(item.id);
                      return (
                        <th
                          key={item.id}
                          className="p-4 sm:p-5 align-top border-b border-r last:border-r-0 border-slate-200 min-w-[230px] bg-white"
                        >
                          <div className="flex items-start justify-between gap-2">
                            <div className="flex flex-wrap items-center gap-1.5">
                              <Badge
                                variant={
                                  item.kategori === "CPNS" ? "default" : "sky"
                                }
                              >
                                {item.kategori}
                              </Badge>
                              {item.jenis_formasi !== "Umum" && (
                                <Badge variant="amber">
                                  {item.jenis_formasi}
                                </Badge>
                              )}
                            </div>

                            <div className="flex items-center gap-1 shrink-0">
                              <button
                                type="button"
                                onClick={() => toggleBookmark(item)}
                                aria-label="Simpan formasi"
                                className="rounded-lg p-1.5 text-slate-400 hover:bg-slate-100 hover:text-slate-800 cursor-pointer"
                              >
                                <Bookmark
                                  className={cn(
                                    "h-3.5 w-3.5",
                                    saved && "fill-orange-500 text-orange-500"
                                  )}
                                />
                              </button>
                              {!sharedItems && (
                                <button
                                  type="button"
                                  onClick={() => removeFromCompare(item.id)}
                                  aria-label={`Hapus ${item.jabatan}`}
                                  className="rounded-lg p-1.5 text-slate-400 hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                                >
                                  <X className="h-3.5 w-3.5" />
                                </button>
                              )}
                            </div>
                          </div>

                          <h2 className="mt-2.5 text-sm sm:text-[15px] font-semibold leading-snug text-slate-900">
                            {item.jabatan}
                          </h2>
                          <p className="mt-1 text-xs font-normal text-slate-500">
                            {item.instansi}
                          </p>
                        </th>
                      );
                    })}
                  </tr>
                </thead>

                <tbody className="divide-y divide-slate-100 text-xs sm:text-sm">
                  {/* Rentang Gaji */}
                  <tr>
                    <td className="sticky left-0 z-20 bg-slate-50 p-4 font-medium text-slate-600 border-b border-r border-slate-200 shadow-[1px_0_0_0_#e2e8f0]">
                      Rentang Gaji
                    </td>
                    {items.map((item) => {
                      const isBest =
                        bestMetrics.maxGaji !== null &&
                        item.gaji_max === bestMetrics.maxGaji;
                      return (
                        <td
                          key={item.id}
                          className={cn(
                            "p-4 sm:px-5 align-top border-b border-r last:border-r-0 border-slate-200 tabular-nums",
                            isBest ? "bg-blue-50/70" : "bg-white"
                          )}
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={cn(
                                  "font-semibold",
                                  isBest ? "text-blue-700" : "text-slate-900"
                                )}
                              >
                                {formatSalaryRange(item.gaji_min, item.gaji_max)}
                              </span>
                              {isBest && (
                                <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                                  Tertinggi
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500">
                              {item.gaji_min > 0 || item.gaji_max > 0
                                ? `${formatRupiah(item.gaji_min)} – ${formatRupiah(item.gaji_max)}`
                                : "Data gaji belum tercantum"}
                            </p>
                          </div>
                        </td>
                      );
                    })}
                  </tr>

                  {/* Rasio Persaingan */}
                  <tr>
                    <td className="sticky left-0 z-20 bg-slate-50 p-4 font-medium text-slate-600 border-b border-r border-slate-200 shadow-[1px_0_0_0_#e2e8f0]">
                      Rasio Persaingan
                    </td>
                    {items.map((item) => {
                      const comp = getCompetitionInfo(item.rasio_persaingan);
                      const isBest =
                        bestMetrics.minRasio !== null &&
                        item.rasio_persaingan === bestMetrics.minRasio;
                      return (
                        <td
                          key={item.id}
                          className={cn(
                            "p-4 sm:px-5 align-top border-b border-r last:border-r-0 border-slate-200 tabular-nums",
                            isBest ? "bg-blue-50/70" : "bg-white"
                          )}
                        >
                          <div className="space-y-1.5">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={cn(
                                  "font-semibold",
                                  isBest ? "text-blue-700" : "text-slate-900"
                                )}
                              >
                                {formatRatio(item.rasio_persaingan)}
                              </span>
                              {isBest && (
                                <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                                  Peluang Terbaik
                                </span>
                              )}
                            </div>
                            <span
                              className={cn(
                                "inline-flex items-center gap-1 rounded-full border px-2 py-0.5 text-[10px] font-medium",
                                comp.badgeClass
                              )}
                            >
                              <span
                                className={cn(
                                  "h-1.5 w-1.5 rounded-full",
                                  comp.dotClass
                                )}
                              />
                              {comp.label}
                            </span>
                          </div>
                        </td>
                      );
                    })}
                  </tr>

                  {/* Kuota & Pelamar */}
                  <tr>
                    <td className="sticky left-0 z-20 bg-slate-50 p-4 font-medium text-slate-600 border-b border-r border-slate-200 shadow-[1px_0_0_0_#e2e8f0]">
                      Kuota &amp; Pelamar
                    </td>
                    {items.map((item) => {
                      const isBest =
                        bestMetrics.maxKuota !== null &&
                        item.kuota === bestMetrics.maxKuota;
                      return (
                        <td
                          key={item.id}
                          className={cn(
                            "p-4 sm:px-5 align-top border-b border-r last:border-r-0 border-slate-200 tabular-nums",
                            isBest ? "bg-blue-50/70" : "bg-white"
                          )}
                        >
                          <div className="space-y-1">
                            <div className="flex flex-wrap items-center gap-2">
                              <span
                                className={cn(
                                  "font-semibold",
                                  isBest ? "text-blue-700" : "text-slate-900"
                                )}
                              >
                                {formatNumber(item.kuota)} formasi
                              </span>
                              {isBest && (
                                <span className="rounded-full bg-blue-600 px-2 py-0.5 text-[10px] font-semibold text-white">
                                  Terbanyak
                                </span>
                              )}
                            </div>
                            <p className="text-[11px] text-slate-500">
                              Pelamar:{" "}
                              {item.jumlah_pelamar !== null
                                ? formatNumber(item.jumlah_pelamar)
                                : "Belum rilis"}
                            </p>
                          </div>
                        </td>
                      );
                    })}
                  </tr>

                  {/* Unit Penempatan */}
                  <tr>
                    <td className="sticky left-0 z-20 bg-slate-50 p-4 font-medium text-slate-600 border-b border-r border-slate-200 shadow-[1px_0_0_0_#e2e8f0]">
                      Unit Penempatan
                    </td>
                    {items.map((item) => (
                      <td
                        key={item.id}
                        className="p-4 sm:px-5 align-top border-b border-r last:border-r-0 border-slate-200 bg-white text-slate-700 leading-relaxed"
                      >
                        {item.unit_penempatan}
                      </td>
                    ))}
                  </tr>

                  {/* Lokasi */}
                  <tr>
                    <td className="sticky left-0 z-20 bg-slate-50 p-4 font-medium text-slate-600 border-b border-r border-slate-200 shadow-[1px_0_0_0_#e2e8f0]">
                      Lokasi Penempatan
                    </td>
                    {items.map((item) => (
                      <td
                        key={item.id}
                        className="p-4 sm:px-5 align-top border-b border-r last:border-r-0 border-slate-200 bg-white"
                      >
                        {item.is_nasional ? (
                          <Badge variant="sky">
                            <Globe2 className="h-3 w-3" />
                            Seluruh Indonesia / Pusat
                          </Badge>
                        ) : (
                          <div className="space-y-1">
                            <Badge variant="blue">
                              <MapPin className="h-3 w-3" />
                              {item.kota_tag}
                              {item.provinsi_tag ? `, ${item.provinsi_tag}` : ""}
                            </Badge>
                            {item.lokasi_source && (
                              <p className="text-[11px] text-slate-500">
                                {item.lokasi_source}
                              </p>
                            )}
                          </div>
                        )}
                      </td>
                    ))}
                  </tr>

                  {/* Jenis Formasi */}
                  <tr>
                    <td className="sticky left-0 z-20 bg-slate-50 p-4 font-medium text-slate-600 border-b border-r border-slate-200 shadow-[1px_0_0_0_#e2e8f0]">
                      Jenis Formasi
                    </td>
                    {items.map((item) => (
                      <td
                        key={item.id}
                        className="p-4 sm:px-5 align-top border-b border-r last:border-r-0 border-slate-200 bg-white text-slate-800"
                      >
                        {item.jenis_formasi}
                      </td>
                    ))}
                  </tr>

                  {/* Kualifikasi Pendidikan */}
                  <tr>
                    <td className="sticky left-0 z-20 bg-slate-50 p-4 font-medium text-slate-600 border-r border-slate-200 shadow-[1px_0_0_0_#e2e8f0]">
                      Kualifikasi Pendidikan
                    </td>
                    {items.map((item) => (
                      <td
                        key={item.id}
                        className="p-4 sm:px-5 align-top border-r last:border-r-0 border-slate-200 bg-white"
                      >
                        <div className="flex flex-wrap gap-1 mb-2">
                          {item.jenjang.map((j) => (
                            <span
                              key={j}
                              className="rounded border border-slate-300 bg-slate-100 px-1.5 py-0.5 text-[11px] font-semibold text-slate-800"
                            >
                              {j}
                            </span>
                          ))}
                        </div>
                        <div className="flex flex-wrap gap-1">
                          {item.jurusan.map((jur) => (
                            <span
                              key={jur}
                              className="rounded border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-700"
                            >
                              {jur}
                            </span>
                          ))}
                        </div>
                      </td>
                    ))}
                  </tr>
                </tbody>
              </table>
            </div>

            {/* Quick Add from Bookmarks */}
            {!sharedItems &&
              items.length < MAX_COMPARE_ITEMS &&
              quickAddCandidates.length > 0 && (
                <section className="rounded-2xl border border-slate-200 bg-white p-5 space-y-3">
                  <div className="flex items-center justify-between">
                    <h3 className="text-sm font-semibold text-slate-900">
                      Tambah Cepat dari Formasi Tersimpan
                    </h3>
                    <span className="text-xs text-slate-500">
                      Sisa {MAX_COMPARE_ITEMS - items.length} slot
                    </span>
                  </div>
                  <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-2.5">
                    {quickAddCandidates.slice(0, 3).map((b) => (
                      <button
                        key={b.id}
                        type="button"
                        onClick={() => addToCompare(b)}
                        className="flex items-center justify-between gap-2 rounded-xl border border-slate-200 bg-slate-50 p-3 text-left transition-colors hover:border-blue-300 hover:bg-blue-50 cursor-pointer"
                      >
                        <div className="min-w-0">
                          <p className="truncate text-xs font-semibold text-slate-900">
                            {b.jabatan}
                          </p>
                          <p className="truncate text-[11px] text-slate-500">
                            {b.instansi}
                          </p>
                        </div>
                        <Plus className="h-4 w-4 shrink-0 text-blue-600" />
                      </button>
                    ))}
                  </div>
                </section>
              )}
          </div>
        )}
      </main>
    </div>
  );
}
