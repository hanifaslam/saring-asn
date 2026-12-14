"use client";

import React from "react";
import { useRouter } from "next/navigation";
import {
  ArrowRight,
  Bookmark,
  Check,
  GitCompareArrows,
  Globe2,
  MapPin,
  Plus,
  Trash2,
} from "lucide-react";
import { MAX_COMPARE_ITEMS, useAppState } from "@/context/app-state";
import {
  Sheet,
  SheetContent,
  SheetDescription,
  SheetHeader,
  SheetTitle,
} from "@/components/ui/sheet";
import { Button } from "@/components/ui/button";
import {
  cn,
  formatNumber,
  formatRatio,
  formatSalaryRange,
  getCompetitionInfo,
} from "@/lib/utils";

export function BookmarksDrawer() {
  const router = useRouter();
  const {
    bookmarks,
    isBookmarksOpen,
    setBookmarksOpen,
    removeBookmark,
    clearBookmarks,
    isInCompare,
    toggleCompare,
    replaceCompareList,
    showToast,
  } = useAppState();

  const handleCompareSaved = () => {
    const toCompare = bookmarks.slice(0, MAX_COMPARE_ITEMS);
    replaceCompareList(toCompare);
    setBookmarksOpen(false);
    showToast(
      `Membandingkan ${toCompare.length} formasi tersimpan`,
      "success"
    );
    router.push("/compare");
  };

  return (
    <Sheet open={isBookmarksOpen} onOpenChange={setBookmarksOpen}>
      <SheetContent side="right" className="p-0">
        <SheetHeader>
          <div className="flex items-center gap-2">
            <Bookmark className="h-4 w-4 text-orange-500 fill-orange-500" />
            <SheetTitle>Formasi Tersimpan</SheetTitle>
            <span className="rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-700 tabular-nums">
              {bookmarks.length}
            </span>
          </div>
          <SheetDescription>
            Disimpan lokal di browser Anda tanpa perlu login.
          </SheetDescription>
        </SheetHeader>

        {/* Body */}
        <div className="flex-1 overflow-y-auto px-5 py-4 bg-[#f7f7f5]">
          {bookmarks.length === 0 ? (
            <div className="flex h-full min-h-[280px] flex-col items-center justify-center text-center px-4">
              <div className="mb-3 flex h-12 w-12 items-center justify-center rounded-2xl border border-slate-200 bg-white text-slate-400">
                <Bookmark className="h-5 w-5" />
              </div>
              <p className="text-sm font-semibold text-slate-800">
                Belum ada formasi tersimpan
              </p>
              <p className="mt-1 max-w-[260px] text-xs leading-relaxed text-slate-500">
                Klik ikon bookmark pada kartu formasi untuk menyimpan incaran
                CPNS/PPPK Anda di sini.
              </p>
            </div>
          ) : (
            <div className="space-y-3">
              {bookmarks.map((item) => {
                const compared = isInCompare(item.id);
                const comp = getCompetitionInfo(item.rasio_persaingan);
                return (
                  <div
                    key={item.id}
                    className="rounded-xl border border-slate-200 bg-white p-3.5 shadow-xs transition-colors hover:border-slate-300"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <div className="min-w-0 space-y-0.5">
                        <p className="truncate text-[11px] font-medium text-slate-500">
                          {item.instansi}
                        </p>
                        <h4 className="text-sm font-semibold leading-snug text-slate-900">
                          {item.jabatan}
                        </h4>
                      </div>
                      <button
                        type="button"
                        onClick={() => removeBookmark(item.id)}
                        aria-label={`Hapus ${item.jabatan} dari tersimpan`}
                        className="shrink-0 rounded-lg p-1.5 text-slate-400 transition-colors hover:bg-rose-50 hover:text-rose-600 cursor-pointer"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>

                    <div className="mt-2 flex flex-wrap items-center gap-1.5 text-[11px] text-slate-600">
                      {item.is_nasional ? (
                        <span className="inline-flex items-center gap-1 text-sky-700 font-medium">
                          <Globe2 className="h-3 w-3" />
                          Nasional / Pusat
                        </span>
                      ) : (
                        item.kota_tag && (
                          <span className="inline-flex items-center gap-1 text-blue-700 font-medium">
                            <MapPin className="h-3 w-3" />
                            {item.kota_tag}
                          </span>
                        )
                      )}
                      <span className="text-slate-300">·</span>
                      <span className="tabular-nums text-slate-900 font-semibold">
                        {formatSalaryRange(item.gaji_min, item.gaji_max)}
                      </span>
                    </div>

                    <div className="mt-3 flex items-center justify-between gap-2 border-t border-slate-100 pt-2.5">
                      <div className="flex items-center gap-2 text-[11px] tabular-nums text-slate-500">
                        <span>Kuota {formatNumber(item.kuota)}</span>
                        <span className="text-slate-300">·</span>
                        <span className="inline-flex items-center gap-1 text-slate-700">
                          <span
                            className={cn(
                              "h-1.5 w-1.5 rounded-full",
                              comp.dotClass
                            )}
                          />
                          {formatRatio(item.rasio_persaingan)}
                        </span>
                      </div>

                      <button
                        type="button"
                        onClick={() => toggleCompare(item)}
                        className={cn(
                          "inline-flex items-center gap-1 rounded-md border px-2 py-1 text-[11px] font-medium transition-colors cursor-pointer",
                          compared
                            ? "border-blue-600 bg-blue-600 text-white"
                            : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                        )}
                      >
                        {compared ? (
                          <>
                            <Check className="h-3 w-3" />
                            Di Compare
                          </>
                        ) : (
                          <>
                            <Plus className="h-3 w-3" />
                            Compare
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                );
              })}
            </div>
          )}
        </div>

        {/* Footer Actions */}
        {bookmarks.length > 0 && (
          <div className="border-t border-slate-200 bg-white px-5 py-4 space-y-2">
            {bookmarks.length >= 2 && (
              <Button
                onClick={handleCompareSaved}
                className="w-full justify-between"
              >
                <span className="inline-flex items-center gap-2">
                  <GitCompareArrows className="h-4 w-4" />
                  Bandingkan{" "}
                  {Math.min(bookmarks.length, MAX_COMPARE_ITEMS)} Formasi
                </span>
                <ArrowRight className="h-4 w-4" />
              </Button>
            )}
            <Button
              variant="ghost"
              size="sm"
              onClick={clearBookmarks}
              className="w-full text-slate-500 hover:text-rose-600 hover:bg-rose-50"
            >
              <Trash2 className="h-3.5 w-3.5" />
              Bersihkan Semua Tersimpan
            </Button>
          </div>
        )}
      </SheetContent>
    </Sheet>
  );
}
