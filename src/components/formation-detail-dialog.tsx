"use client";

import React, { useEffect, useState } from "react";
import {
  Bookmark,
  Building2,
  Check,
  FileCheck2,
  GitCompareArrows,
  Globe2,
  GraduationCap,
  MapPin,
  Users,
  Wallet,
} from "lucide-react";
import type { Formation, FormationRequirement } from "@/types/formation";
import { useAppState } from "@/context/app-state";
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogTitle,
} from "@/components/ui/dialog";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  cn,
  formatNumber,
  formatRatio,
  formatRupiah,
  getCompetitionInfo,
} from "@/lib/utils";

interface FormationDetailDialogProps {
  formation: Formation | null;
  onClose: () => void;
}

export function FormationDetailDialog({
  formation,
  onClose,
}: FormationDetailDialogProps) {
  const { isBookmarked, toggleBookmark, isInCompare, toggleCompare } =
    useAppState();

  const [reqCache, setReqCache] = useState<{
    id: string;
    items: FormationRequirement[];
  } | null>(null);
  const [loadingReqs, setLoadingReqs] = useState(false);

  const formationId = formation?.id ?? null;
  const hasReqsCount = (formation?.persyaratan_count ?? 0) > 0;

  useEffect(() => {
    if (!formationId || !hasReqsCount) return;

    let cancelled = false;
    async function loadRequirements() {
      setLoadingReqs(true);
      try {
        const res = await fetch(
          `/api/formations?requirementsFor=${encodeURIComponent(formationId!)}`
        );
        if (!res.ok) return;
        const json = (await res.json()) as {
          persyaratan: FormationRequirement[];
        };
        if (!cancelled) {
          setReqCache({
            id: formationId!,
            items: Array.isArray(json.persyaratan) ? json.persyaratan : [],
          });
        }
      } finally {
        if (!cancelled) setLoadingReqs(false);
      }
    }

    loadRequirements();
    return () => {
      cancelled = true;
    };
  }, [formationId, hasReqsCount]);

  if (!formation) return null;

  const saved = isBookmarked(formation.id);
  const compared = isInCompare(formation.id);
  const competition = getCompetitionInfo(formation.rasio_persaingan);
  const requirements =
    reqCache?.id === formation.id
      ? reqCache.items
      : formation.persyaratan ?? [];

  return (
    <Dialog open={Boolean(formation)} onOpenChange={(open) => !open && onClose()}>
      <DialogContent className="max-w-2xl">
        <div className="space-y-5">
          {/* Header */}
          <div className="space-y-2 pr-8">
            <div className="flex flex-wrap items-center gap-1.5">
              <Badge variant={formation.kategori === "CPNS" ? "default" : "sky"}>
                {formation.kategori}
              </Badge>
              <Badge
                variant={formation.jenis_formasi === "Umum" ? "subtle" : "amber"}
              >
                Formasi {formation.jenis_formasi}
              </Badge>
            </div>
            <DialogTitle>{formation.jabatan}</DialogTitle>
            <DialogDescription className="flex items-center gap-1.5 text-slate-600">
              <Building2 className="h-3.5 w-3.5 shrink-0 text-slate-400" />
              <span>{formation.instansi}</span>
            </DialogDescription>
          </div>

          {/* Key Numbers Grid */}
          <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1">
              <div className="flex items-center gap-1.5 text-[11px] font-medium text-slate-500">
                <Wallet className="h-3.5 w-3.5 text-blue-600" />
                Estimasi Rentang Gaji
              </div>
              <div className="text-sm font-semibold text-slate-900 tabular-nums">
                {formation.gaji_min > 0 || formation.gaji_max > 0
                  ? `${formatRupiah(formation.gaji_min)} – ${formatRupiah(formation.gaji_max)}`
                  : "Belum tercantum di SSCASN"}
              </div>
              {(formation.usia_min || formation.usia_max) && (
                <p className="text-[11px] text-slate-500 tabular-nums">
                  Batas usia: {formation.usia_min ?? "-"} –{" "}
                  {formation.usia_max ?? "-"} tahun
                </p>
              )}
            </div>

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3.5 space-y-1.5">
              <div className="flex items-center justify-between gap-2 text-[11px] font-medium text-slate-500">
                <span className="flex items-center gap-1.5">
                  <Users className="h-3.5 w-3.5 text-slate-400" />
                  Rasio &amp; Keketatan
                </span>
                <span
                  className={cn(
                    "inline-flex shrink-0 whitespace-nowrap items-center gap-1 rounded-full border px-2 py-0.5 text-[10px]",
                    competition.badgeClass
                  )}
                >
                  {competition.label}
                </span>
              </div>
              <div className="flex items-baseline justify-between gap-2 tabular-nums">
                <span className="text-sm font-semibold text-slate-900">
                  {formatRatio(formation.rasio_persaingan)}
                </span>
                <span className="text-xs text-slate-600">
                  {formatNumber(formation.kuota)} kuota ·{" "}
                  {formation.jumlah_pelamar !== null
                    ? `${formatNumber(formation.jumlah_pelamar)} pelamar`
                    : "pelamar belum rilis"}
                </span>
              </div>
              {formation.rasio_persaingan !== null && (
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-200">
                  <div
                    className={cn("h-full rounded-full", competition.barClass)}
                    style={{ width: `${competition.barPercent}%` }}
                  />
                </div>
              )}
            </div>
          </div>

          {/* Unit Penempatan & Lokasi */}
          <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-2">
            <div className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              Unit Penempatan &amp; Lokasi
            </div>
            <p className="text-sm text-slate-800 leading-relaxed">
              {formation.unit_penempatan}
            </p>
            <div className="flex flex-wrap items-center gap-2 pt-1">
              {formation.is_nasional ? (
                <Badge variant="sky">
                  <Globe2 className="h-3 w-3" />
                  Penempatan Seluruh Indonesia / Pusat
                </Badge>
              ) : (
                <Badge variant="blue">
                  <MapPin className="h-3 w-3" />
                  {formation.kota_tag}
                  {formation.provinsi_tag ? `, ${formation.provinsi_tag}` : ""}
                </Badge>
              )}
              {formation.lokasi_source && (
                <span className="text-[11px] text-slate-500">
                  {formation.lokasi_source}
                </span>
              )}
            </div>
          </div>

          {/* Kualifikasi Pendidikan */}
          <div className="space-y-2.5">
            <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
              <GraduationCap className="h-3.5 w-3.5" />
              Kualifikasi Pendidikan
            </div>
            <div className="flex flex-wrap gap-1.5">
              {formation.jenjang.map((j) => (
                <span
                  key={j}
                  className="rounded-md border border-slate-300 bg-slate-100 px-2.5 py-1 text-xs font-semibold text-slate-800"
                >
                  {j}
                </span>
              ))}
            </div>
            <div className="flex flex-wrap gap-1.5">
              {formation.jurusan.map((jur) => (
                <span
                  key={jur}
                  className="rounded-lg border border-slate-200 bg-white px-2.5 py-1 text-xs text-slate-700"
                >
                  {jur}
                </span>
              ))}
            </div>
          </div>

          {/* Info Tambahan SSCASN */}
          {(formation.jobdesc ||
            formation.nama_event ||
            formation.is_butuh_str ||
            formation.is_disabilitas ||
            hasReqsCount) && (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4 space-y-3">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
                  Info Resmi SSCASN 2026
                </span>
                <div className="flex flex-wrap items-center gap-1.5">
                  {formation.is_butuh_str && (
                    <Badge variant="amber">Wajib STR</Badge>
                  )}
                  {formation.is_disabilitas && (
                    <Badge variant="sky">Terbuka Disabilitas</Badge>
                  )}
                  {hasReqsCount && (
                    <Badge variant="subtle">
                      {formation.persyaratan_count} syarat dokumen
                    </Badge>
                  )}
                </div>
              </div>

              {formation.nama_event && (
                <p className="text-xs font-semibold text-slate-800">
                  {formation.nama_event}
                  {formation.jenis_pengadaan
                    ? ` · ${formation.jenis_pengadaan}`
                    : ""}
                </p>
              )}

              {formation.jobdesc && (
                <p className="text-xs leading-relaxed text-slate-600">
                  {formation.jobdesc}
                </p>
              )}

              {/* Daftar Syarat Dokumen */}
              {hasReqsCount && (
                <div className="space-y-2 border-t border-slate-200/80 pt-3">
                  <div className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-600">
                    <FileCheck2 className="h-3.5 w-3.5 text-blue-600" />
                    Syarat Dokumen ({formation.persyaratan_count})
                  </div>

                  {loadingReqs && requirements.length === 0 ? (
                    <div className="space-y-2" aria-busy="true">
                      {Array.from({ length: 2 }).map((_, idx) => (
                        <div
                          key={idx}
                          className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-3"
                        >
                          <div className="skeleton-shimmer h-5 w-5 shrink-0 rounded-full" />
                          <div className="flex-1 space-y-1.5">
                            <div className="skeleton-shimmer h-3.5 w-full rounded" />
                            <div className="skeleton-shimmer h-3.5 w-2/3 rounded" />
                            <div className="skeleton-shimmer h-4 w-12 rounded" />
                          </div>
                        </div>
                      ))}
                    </div>
                  ) : requirements.length > 0 ? (
                    <ol className="space-y-2">
                      {requirements.map((req, idx) => (
                        <li
                          key={req.id}
                          className="flex items-start gap-2.5 rounded-lg border border-slate-200 bg-white p-3"
                        >
                          <span className="mt-0.5 flex h-5 w-5 shrink-0 items-center justify-center rounded-full bg-slate-100 text-[11px] font-semibold text-slate-700 tabular-nums">
                            {idx + 1}
                          </span>
                          <div className="min-w-0 flex-1 space-y-1">
                            <p className="whitespace-pre-line text-xs leading-relaxed text-slate-700">
                              {req.nama}
                            </p>
                            <span
                              className={cn(
                                "inline-flex items-center rounded px-1.5 py-0.5 text-[10px] font-semibold",
                                req.mandatory
                                  ? "bg-orange-50 text-orange-700 border border-orange-200"
                                  : "bg-slate-100 text-slate-600 border border-slate-200"
                              )}
                            >
                              {req.mandatory ? "Wajib" : "Opsional"}
                            </span>
                          </div>
                        </li>
                      ))}
                    </ol>
                  ) : (
                    <p className="text-xs text-slate-500">
                      Rincian syarat dokumen belum tersedia di snapshot ini.
                    </p>
                  )}
                </div>
              )}
            </div>
          )}

          {/* Actions */}
          <div className="flex flex-col-reverse sm:flex-row items-stretch sm:items-center justify-end gap-2 border-t border-slate-100 pt-4">
            <Button
              variant="outline"
              onClick={() => toggleBookmark(formation)}
              className="gap-2"
            >
              <Bookmark
                className={cn(
                  "h-4 w-4",
                  saved && "fill-orange-500 text-orange-500"
                )}
              />
              {saved ? "Tersimpan" : "Simpan Formasi"}
            </Button>

            <Button
              variant={compared ? "secondary" : "default"}
              onClick={() => toggleCompare(formation)}
              className="gap-2"
            >
              {compared ? (
                <>
                  <Check className="h-4 w-4 text-blue-600" />
                  Sudah di Perbandingan
                </>
              ) : (
                <>
                  <GitCompareArrows className="h-4 w-4" />
                  Tambah ke Bandingkan
                </>
              )}
            </Button>
          </div>
        </div>
      </DialogContent>
    </Dialog>
  );
}
