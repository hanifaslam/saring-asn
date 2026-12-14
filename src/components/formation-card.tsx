"use client";

import React from "react";
import {
  Bookmark,
  Building2,
  Check,
  Globe2,
  MapPin,
  Plus,
  Users,
  Wallet,
} from "lucide-react";
import type { Formation } from "@/types/formation";
import { useAppState } from "@/context/app-state";
import { Badge } from "@/components/ui/badge";
import {
  Tooltip,
  TooltipContent,
  TooltipTrigger,
} from "@/components/ui/tooltip";
import {
  cn,
  formatNumber,
  formatRatio,
  formatSalaryRange,
  getCompetitionInfo,
} from "@/lib/utils";

interface FormationCardProps {
  formation: Formation;
  onSelectDetail: (formation: Formation) => void;
}

export function FormationCard({
  formation,
  onSelectDetail,
}: FormationCardProps) {
  const { isBookmarked, toggleBookmark, isInCompare, toggleCompare, hydrated } =
    useAppState();

  const saved = hydrated && isBookmarked(formation.id);
  const compared = hydrated && isInCompare(formation.id);
  const competition = getCompetitionInfo(formation.rasio_persaingan);

  const visibleJurusan = formation.jurusan.slice(0, 3);
  const extraJurusanCount = formation.jurusan.length - visibleJurusan.length;

  return (
    <article
      className={cn(
        "group relative flex flex-col overflow-hidden rounded-2xl border bg-white transition-all duration-150",
        compared
          ? "border-blue-500 ring-2 ring-blue-600/15 shadow-sm"
          : "border-slate-200/90 shadow-[0_1px_2px_rgba(15,23,42,0.03)] hover:border-slate-300 hover:shadow-sm"
      )}
    >
      {/* Top Body */}
      <div className="flex flex-1 flex-col gap-3 p-4 sm:p-5">
        {/* Header Row */}
        <div className="flex items-start justify-between gap-3">
          <div className="flex flex-wrap items-center gap-1.5 min-w-0">
            <span className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-600">
              <Building2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span className="truncate max-w-[220px] sm:max-w-[340px]">
                {formation.instansi}
              </span>
            </span>
            <Badge
              variant={formation.kategori === "CPNS" ? "default" : "sky"}
              className="text-[10px]"
            >
              {formation.kategori}
            </Badge>
            {formation.jenis_formasi !== "Umum" && (
              <Badge variant="amber" className="text-[10px]">
                {formation.jenis_formasi}
              </Badge>
            )}
          </div>

          <div className="flex items-center gap-1.5 shrink-0">
            <button
              type="button"
              onClick={() => toggleCompare(formation)}
              aria-pressed={compared}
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
                  <span className="hidden sm:inline">Dipilih</span>
                </>
              ) : (
                <>
                  <Plus className="h-3 w-3" />
                  <span className="hidden sm:inline">Bandingkan</span>
                </>
              )}
            </button>

            <button
              type="button"
              onClick={() => toggleBookmark(formation)}
              aria-label={saved ? "Hapus dari tersimpan" : "Simpan formasi ini"}
              aria-pressed={saved}
              className={cn(
                "inline-flex h-7 w-7 items-center justify-center rounded-lg border transition-all cursor-pointer",
                saved
                  ? "border-orange-200 bg-orange-50 text-orange-600"
                  : "border-slate-200 bg-white text-slate-500 hover:border-slate-300 hover:bg-slate-50 hover:text-slate-900"
              )}
            >
              <Bookmark
                className={cn("h-3.5 w-3.5", saved && "fill-orange-500")}
              />
            </button>
          </div>
        </div>

        {/* Jabatan Title */}
        <div className="space-y-1.5">
          <button
            type="button"
            onClick={() => onSelectDetail(formation)}
            className="text-left focus-visible:outline-none focus-visible:underline cursor-pointer"
          >
            <h3 className="text-[15px] sm:text-base font-semibold leading-snug tracking-tight text-slate-900 transition-colors group-hover:text-blue-700">
              {formation.jabatan}
            </h3>
          </button>

          {/* Unit Penempatan & Location */}
          <div className="flex flex-wrap items-center gap-x-2.5 gap-y-1.5 text-xs text-slate-600">
            <span className="line-clamp-1">{formation.unit_penempatan}</span>

            {formation.is_nasional ? (
              <Badge variant="sky" className="shrink-0">
                <Globe2 className="h-3 w-3" />
                Penempatan Nasional / Pusat
              </Badge>
            ) : (
              formation.kota_tag && (
                <Tooltip>
                  <TooltipTrigger asChild>
                    <span className="inline-flex shrink-0 cursor-help items-center gap-1 rounded-md border border-blue-200 bg-blue-50 px-2 py-0.5 text-[11px] font-medium text-blue-700">
                      <MapPin className="h-3 w-3" />
                      {formation.kota_tag}
                      {formation.provinsi_tag ? `, ${formation.provinsi_tag}` : ""}
                    </span>
                  </TooltipTrigger>
                  <TooltipContent>
                    {formation.lokasi_source ??
                      "Diekstrak otomatis dari nama unit penempatan"}
                  </TooltipContent>
                </Tooltip>
              )
            )}
          </div>
        </div>

        {/* Jenjang & Jurusan */}
        <div className="flex flex-wrap items-center gap-1.5 pt-0.5">
          {formation.jenjang.map((j) => (
            <span
              key={j}
              className="rounded-md border border-slate-300 bg-slate-100 px-2 py-0.5 text-[11px] font-semibold text-slate-800"
            >
              {j}
            </span>
          ))}
          <span className="text-slate-300">·</span>
          {visibleJurusan.map((jur) => (
            <span
              key={jur}
              className="rounded-md border border-slate-200 bg-slate-50 px-2 py-0.5 text-[11px] text-slate-700"
            >
              {jur}
            </span>
          ))}
          {extraJurusanCount > 0 && (
            <button
              type="button"
              onClick={() => onSelectDetail(formation)}
              className="rounded-md px-1.5 py-0.5 text-[11px] font-medium text-blue-600 hover:bg-blue-50 cursor-pointer"
            >
              +{extraJurusanCount} lainnya
            </button>
          )}
        </div>
      </div>

      {/* Bottom Metric Strip */}
      <div className="grid grid-cols-1 sm:grid-cols-3 divide-y sm:divide-y-0 sm:divide-x divide-slate-200/80 border-t border-slate-100 bg-slate-50/75">
        <div className="flex items-center justify-between sm:flex-col sm:items-start sm:justify-center gap-0.5 px-4 py-2.5 sm:py-3">
          <span className="flex items-center gap-1.5 text-[11px] text-slate-500">
            <Wallet className="h-3 w-3 text-slate-400" />
            Rentang Gaji
          </span>
          <span className="text-[13px] sm:text-sm font-semibold text-slate-900 tabular-nums">
            {formatSalaryRange(formation.gaji_min, formation.gaji_max)}
          </span>
        </div>

        <div className="flex items-center justify-between sm:flex-col sm:items-start sm:justify-center gap-0.5 px-4 py-2.5 sm:py-3">
          <span className="flex items-center gap-1.5 text-[11px] text-slate-500">
            <Users className="h-3 w-3 text-slate-400" />
            Kuota / Pelamar
          </span>
          <div className="flex items-baseline gap-1.5 tabular-nums">
            <span className="text-[13px] sm:text-sm font-semibold text-slate-900">
              {formatNumber(formation.kuota)}
            </span>
            <span className="text-[11px] text-slate-500">
              /{" "}
              {formation.jumlah_pelamar !== null
                ? `${formatNumber(formation.jumlah_pelamar)} pelamar`
                : "belum rilis"}
            </span>
          </div>
        </div>

        <div className="flex items-center justify-between sm:flex-col sm:items-start sm:justify-center gap-1 px-4 py-2.5 sm:py-3">
          <span className="text-[11px] text-slate-500">Rasio Persaingan</span>
          <div className="flex items-center gap-2">
            <span className="text-[13px] sm:text-sm font-semibold text-slate-900 tabular-nums">
              {formatRatio(formation.rasio_persaingan)}
            </span>
            <Tooltip>
              <TooltipTrigger asChild>
                <span
                  className={cn(
                    "inline-flex items-center gap-1 whitespace-nowrap rounded-full border px-2 py-0.5 text-[10px] font-medium cursor-help",
                    competition.badgeClass
                  )}
                >
                  <span
                    className={cn(
                      "h-1.5 w-1.5 rounded-full",
                      competition.dotClass
                    )}
                  />
                  {competition.level === "belum_rilis"
                    ? "Belum rilis"
                    : competition.level === "rendah"
                      ? "Rendah"
                      : competition.level === "sedang"
                        ? "Sedang"
                        : "Tinggi"}
                </span>
              </TooltipTrigger>
              <TooltipContent>{competition.description}</TooltipContent>
            </Tooltip>
          </div>
        </div>
      </div>
    </article>
  );
}
