"use client";

import React from "react";
import Image from "next/image";
import Link from "next/link";
import { usePathname } from "next/navigation";
import {
  Bookmark,
  Clock,
  FileText,
  GitCompareArrows,
} from "lucide-react";
import { useAppState } from "@/context/app-state";
import { formatUpdatedWIB } from "@/lib/utils";
import { LAST_UPDATED_ISO } from "@/data/formations-seed";

interface NavbarProps {
  lastUpdated?: string;
}

export function Navbar({ lastUpdated = LAST_UPDATED_ISO }: NavbarProps) {
  const pathname = usePathname();
  const { bookmarks, compareList, setBookmarksOpen, hydrated } = useAppState();
  const formattedDate = formatUpdatedWIB(lastUpdated);

  return (
    <header className="sticky top-0 z-40 border-b border-slate-200 bg-white/95 backdrop-blur-md">
      <div className="mx-auto flex h-14 max-w-7xl items-center justify-between gap-2 sm:gap-3 px-3 sm:px-6">
        {/* Brand */}
        <div className="flex items-center gap-3 min-w-0 shrink-0">
          <Link
            href="/"
            className="group flex items-center gap-2 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-blue-600/35 rounded-lg shrink-0"
          >
            <Image
              src="/logo.png"
              alt="Logo SaringASN"
              width={32}
              height={32}
              priority
              className="h-7 w-7 sm:h-8 sm:w-8 shrink-0 rounded-lg shadow-xs transition-transform duration-150 group-hover:scale-[1.03]"
            />
            <div className="flex items-baseline gap-1.5 whitespace-nowrap">
              <span className="text-sm sm:text-[15px] font-bold tracking-tight text-slate-900">
                Saring<span className="text-blue-600">ASN</span>
              </span>
              <span className="hidden sm:inline-flex rounded border border-slate-200 bg-slate-100 px-1.5 py-0.5 text-[10px] font-semibold text-slate-600">
                2026
              </span>
            </div>
          </Link>

          {/* Status Pembaruan Data — Desktop */}
          <div
            className="hidden lg:flex items-center gap-1.5 rounded-full border border-slate-200 bg-slate-50 px-3 py-1 text-[11px] text-slate-600"
            title={`Sinkronisasi terakhir dari API resmi SSCASN BKN 2026: ${formattedDate}`}
          >
            <Clock className="h-3 w-3 text-slate-400 shrink-0" />
            <span>
              SSCASN BKN ·{" "}
              <strong className="font-medium text-slate-800">{formattedDate}</strong>
            </span>
          </div>
        </div>

        {/* Navigation Actions — compact & non-wrapping on narrow mobile screens */}
        <div className="flex items-center gap-1.5 sm:gap-2 shrink-0">
          <Link
            href="/rekomendasi"
            aria-label="Cocokkan CV"
            className={`inline-flex h-8 sm:h-9 shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg border px-2.5 sm:px-3 text-xs font-semibold transition-all ${
              pathname === "/rekomendasi"
                ? "border-orange-600 bg-orange-600 text-white shadow-xs"
                : "border-orange-200 bg-orange-50 text-orange-700 hover:border-orange-300 hover:bg-orange-100"
            }`}
          >
            <FileText className="h-3.5 w-3.5 shrink-0" />
            <span className="sm:hidden">CV</span>
            <span className="hidden sm:inline">Cocokkan CV</span>
          </Link>

          <Link
            href="/compare"
            aria-label="Bandingkan Formasi"
            className={`inline-flex h-8 sm:h-9 shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg border px-2 sm:px-3 text-xs font-medium transition-all ${
              pathname === "/compare"
                ? "border-blue-600 bg-blue-50 text-blue-700"
                : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
            }`}
          >
            <GitCompareArrows className="h-3.5 w-3.5 shrink-0" />
            <span className="hidden sm:inline">Bandingkan</span>
            {hydrated && compareList.length > 0 && (
              <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-blue-600 px-1 text-[10px] font-semibold text-white tabular-nums">
                {compareList.length}
              </span>
            )}
          </Link>

          <button
            type="button"
            onClick={() => setBookmarksOpen(true)}
            aria-label="Formasi Tersimpan"
            className="inline-flex h-8 sm:h-9 shrink-0 whitespace-nowrap items-center gap-1.5 rounded-lg border border-slate-200 bg-white px-2 sm:px-3 text-xs font-medium text-slate-700 transition-all hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900 cursor-pointer"
          >
            <Bookmark
              className={`h-3.5 w-3.5 shrink-0 ${
                hydrated && bookmarks.length > 0
                  ? "fill-orange-500 text-orange-500"
                  : "text-slate-500"
              }`}
            />
            <span className="hidden sm:inline">Tersimpan</span>
            {hydrated && bookmarks.length > 0 && (
              <span className="inline-flex h-4 min-w-4 items-center justify-center rounded-full bg-slate-900 px-1 text-[10px] font-semibold text-white tabular-nums">
                {bookmarks.length}
              </span>
            )}
          </button>
        </div>
      </div>

      {/* Compact Status Pembaruan Data — Mobile / Tablet */}
      <div className="flex lg:hidden items-center justify-center gap-1.5 border-t border-slate-100 bg-slate-50 px-4 py-1.5 text-[11px] text-slate-600">
        <Clock className="h-3 w-3 text-slate-400 shrink-0" />
        <span className="truncate">
          SSCASN BKN ·{" "}
          <strong className="font-medium text-slate-800">{formattedDate}</strong>
        </span>
      </div>
    </header>
  );
}
