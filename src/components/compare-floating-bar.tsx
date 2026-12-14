"use client";

import React from "react";
import Link from "next/link";
import { usePathname } from "next/navigation";
import { ArrowRight, GitCompareArrows, X } from "lucide-react";
import { MAX_COMPARE_ITEMS, useAppState } from "@/context/app-state";
import { Button } from "@/components/ui/button";

export function CompareFloatingBar() {
  const pathname = usePathname();
  const { compareList, removeFromCompare, clearCompare, hydrated } =
    useAppState();

  if (!hydrated || pathname === "/compare" || compareList.length === 0) {
    return null;
  }

  const remainingSlots = MAX_COMPARE_ITEMS - compareList.length;

  return (
    <div className="fixed inset-x-0 bottom-4 z-40 px-4 pointer-events-none">
      <div className="mx-auto max-w-4xl pointer-events-auto">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3 rounded-2xl border border-slate-200 bg-white/95 p-3 sm:px-4 sm:py-3 shadow-[0_12px_40px_rgba(15,23,42,0.14)] backdrop-blur-xl">
          {/* Selected Chips */}
          <div className="no-scrollbar flex items-center gap-2 overflow-x-auto pb-0.5 sm:pb-0">
            <div className="hidden md:flex h-8 w-8 shrink-0 items-center justify-center rounded-lg border border-blue-200 bg-blue-50 text-blue-600">
              <GitCompareArrows className="h-4 w-4" />
            </div>

            {compareList.map((item) => (
              <div
                key={item.id}
                className="flex items-center gap-2 rounded-xl border border-slate-200 bg-slate-50 pl-2.5 pr-1.5 py-1.5 shrink-0 max-w-[190px]"
              >
                <div className="min-w-0">
                  <p className="truncate text-[11px] font-semibold text-slate-900 leading-tight">
                    {item.jabatan}
                  </p>
                  <p className="truncate text-[10px] text-slate-500 leading-tight">
                    {item.instansi}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() => removeFromCompare(item.id)}
                  aria-label={`Hapus ${item.jabatan} dari perbandingan`}
                  className="rounded-md p-1 text-slate-400 hover:bg-slate-200/80 hover:text-slate-700 cursor-pointer"
                >
                  <X className="h-3 w-3" />
                </button>
              </div>
            ))}

            {Array.from({ length: remainingSlots }).map((_, i) => (
              <div
                key={`slot-${i}`}
                className="hidden sm:flex h-[42px] w-[130px] shrink-0 items-center justify-center rounded-xl border border-dashed border-slate-300 text-[11px] text-slate-400"
              >
                + Slot {compareList.length + i + 1}
              </div>
            ))}
          </div>

          {/* CTA */}
          <div className="flex items-center justify-end gap-2 shrink-0">
            <button
              type="button"
              onClick={clearCompare}
              className="rounded-lg px-2.5 py-1.5 text-xs font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            >
              Reset
            </button>
            <Button
              asChild
              size="sm"
              className="h-9 px-3.5 text-xs"
              variant={compareList.length >= 2 ? "default" : "secondary"}
            >
              <Link href="/compare">
                <span>
                  {compareList.length >= 2
                    ? `Bandingkan (${compareList.length}/${MAX_COMPARE_ITEMS})`
                    : `Pilih 1 lagi (${compareList.length}/${MAX_COMPARE_ITEMS})`}
                </span>
                <ArrowRight className="h-3.5 w-3.5" />
              </Link>
            </Button>
          </div>
        </div>
      </div>
    </div>
  );
}
