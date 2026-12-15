"use client";

import React, { useMemo } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { Button } from "@/components/ui/button";
import {
  Select,
  SelectContent,
  SelectItem,
  SelectTrigger,
  SelectValue,
} from "@/components/ui/select";
import { cn, formatNumber } from "@/lib/utils";

export const PAGE_SIZE_OPTIONS = [10, 20, 50, 100] as const;

interface PaginationBarProps {
  page: number;
  pageSize: number;
  totalItems: number;
  onPageChange: (page: number) => void;
  onPageSizeChange: (pageSize: number) => void;
  disabled?: boolean;
}

function getVisiblePages(current: number, total: number): (number | "...")[] {
  if (total <= 7) {
    return Array.from({ length: total }, (_, i) => i + 1);
  }
  if (current <= 3) {
    return [1, 2, 3, 4, "...", total];
  }
  if (current >= total - 2) {
    return [1, "...", total - 3, total - 2, total - 1, total];
  }
  return [1, "...", current - 1, current, current + 1, "...", total];
}

export function PaginationBar({
  page,
  pageSize,
  totalItems,
  onPageChange,
  onPageSizeChange,
  disabled = false,
}: PaginationBarProps) {
  const totalPages = Math.max(1, Math.ceil(totalItems / pageSize));
  const safePage = Math.max(1, Math.min(totalPages, page));
  const startItem = totalItems === 0 ? 0 : (safePage - 1) * pageSize + 1;
  const endItem = Math.min(totalItems, safePage * pageSize);

  const pages = useMemo(
    () => getVisiblePages(safePage, totalPages),
    [safePage, totalPages]
  );

  if (totalItems === 0) return null;

  return (
    <nav
      aria-label="Navigasi halaman"
      className="flex flex-col sm:flex-row items-center justify-between gap-3 sm:gap-4 border-t border-slate-200 pt-5"
    >
      {/* Left: Page size Select + item range */}
      <div className="flex w-full sm:w-auto items-center justify-between sm:justify-start gap-2.5 text-xs text-slate-600">
        <div className="flex items-center gap-2">
          <span className="text-slate-500 whitespace-nowrap">Tampilkan:</span>
          <Select
            value={String(pageSize)}
            disabled={disabled}
            onValueChange={(val) => onPageSizeChange(Number(val))}
          >
            <SelectTrigger
              aria-label="Jumlah formasi per halaman"
              className="h-8 w-[76px] px-2.5"
            >
              <SelectValue />
            </SelectTrigger>
            <SelectContent align="start">
              {PAGE_SIZE_OPTIONS.map((size) => (
                <SelectItem key={size} value={String(size)}>
                  {size}
                </SelectItem>
              ))}
            </SelectContent>
          </Select>
        </div>

        <span className="text-slate-300 hidden sm:inline">|</span>

        <span className="tabular-nums text-slate-500">
          <strong className="font-semibold text-slate-800">
            {formatNumber(startItem)}–{formatNumber(endItem)}
          </strong>{" "}
          dari{" "}
          <strong className="font-semibold text-slate-800">
            {formatNumber(totalItems)}
          </strong>
        </span>
      </div>

      {/* Right: Page controls */}
      {totalPages > 1 && (
        <>
          {/* Compact mobile pager — fits flush even at 360px on 4-digit page numbers */}
          <div className="flex sm:hidden w-full items-center justify-between gap-1.5">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled || safePage <= 1}
              onClick={() => onPageChange(safePage - 1)}
              aria-label="Halaman sebelumnya"
              className="h-8 gap-1 px-2 text-[11px] shrink-0"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              Sebelumnya
            </Button>

            <span className="text-[11px] text-slate-600 tabular-nums whitespace-nowrap">
              <strong className="font-semibold text-slate-900">
                {formatNumber(safePage)}
              </strong>{" "}
              / {formatNumber(totalPages)}
            </span>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled || safePage >= totalPages}
              onClick={() => onPageChange(safePage + 1)}
              aria-label="Halaman berikutnya"
              className="h-8 gap-1 px-2 text-[11px] shrink-0"
            >
              Berikutnya
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>

          {/* Full numbered pager on sm+ */}
          <div className="hidden sm:flex items-center gap-1">
            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled || safePage <= 1}
              onClick={() => onPageChange(safePage - 1)}
              aria-label="Halaman sebelumnya"
              className="h-8 px-2.5"
            >
              <ChevronLeft className="h-3.5 w-3.5" />
              <span>Sebelumnya</span>
            </Button>

            <div className="flex items-center gap-1 px-0.5">
              {pages.map((p, idx) =>
                p === "..." ? (
                  <span
                    key={`ellipsis-${idx}`}
                    className="px-1.5 text-xs text-slate-400 select-none"
                  >
                    …
                  </span>
                ) : (
                  <button
                    key={p}
                    type="button"
                    disabled={disabled}
                    onClick={() => onPageChange(p)}
                    aria-current={p === safePage ? "page" : undefined}
                    className={cn(
                      "h-8 min-w-8 rounded-lg px-2 text-xs font-medium tabular-nums transition-colors cursor-pointer disabled:opacity-50",
                      p === safePage
                        ? "bg-blue-600 text-white font-semibold shadow-xs"
                        : "border border-transparent text-slate-600 hover:border-slate-200 hover:bg-white hover:text-slate-900"
                    )}
                  >
                    {formatNumber(p)}
                  </button>
                )
              )}
            </div>

            <Button
              type="button"
              variant="outline"
              size="sm"
              disabled={disabled || safePage >= totalPages}
              onClick={() => onPageChange(safePage + 1)}
              aria-label="Halaman berikutnya"
              className="h-8 px-2.5"
            >
              <span>Berikutnya</span>
              <ChevronRight className="h-3.5 w-3.5" />
            </Button>
          </div>
        </>
      )}
    </nav>
  );
}
