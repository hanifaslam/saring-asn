"use client";

import React, { useMemo } from "react";
import { Building2, Globe2, MapPin, RotateCcw, Wallet } from "lucide-react";
import type { FilterFacets, FormationFilters } from "@/types/formation";
import { JurusanAutocomplete } from "@/components/jurusan-autocomplete";
import { SearchableSelect } from "@/components/searchable-select";
import { Switch } from "@/components/ui/switch";
import { Slider } from "@/components/ui/slider";
import { cn, countActiveFilters, formatRupiahCompact } from "@/lib/utils";

interface FilterPanelProps {
  filters: FormationFilters;
  facets: FilterFacets;
  onUpdate: (patch: Partial<FormationFilters>) => void;
  onReset: () => void;
  hideHeader?: boolean;
}

const SALARY_PRESETS = [
  { label: "Semua", value: 0 },
  { label: "≥ 7 jt", value: 7_000_000 },
  { label: "≥ 9 jt", value: 9_000_000 },
  { label: "≥ 12 jt", value: 12_000_000 },
];

export function FilterPanel({
  filters,
  facets,
  onUpdate,
  onReset,
  hideHeader = false,
}: FilterPanelProps) {
  const activeCount = countActiveFilters(filters);

  const availableKota = useMemo(() => {
    if (filters.provinsi && facets.kotaByProvinsi[filters.provinsi]) {
      return facets.kotaByProvinsi[filters.provinsi];
    }
    return facets.allKota;
  }, [facets.allKota, facets.kotaByProvinsi, filters.provinsi]);

  const handleKotaChange = (nextKota: string) => {
    if (!nextKota) {
      onUpdate({ kota: "" });
      return;
    }
    let matchedProvinsi = filters.provinsi;
    if (!matchedProvinsi) {
      for (const [prov, cities] of Object.entries(facets.kotaByProvinsi)) {
        if (cities.includes(nextKota)) {
          matchedProvinsi = prov;
          break;
        }
      }
    }
    onUpdate({ kota: nextKota, provinsi: matchedProvinsi });
  };

  const handleProvinsiChange = (nextProv: string) => {
    const validCities = nextProv ? facets.kotaByProvinsi[nextProv] ?? [] : [];
    const keepKota =
      filters.kota && (!nextProv || validCities.includes(filters.kota))
        ? filters.kota
        : "";
    onUpdate({ provinsi: nextProv, kota: keepKota });
  };

  return (
    <div className="flex flex-col gap-5">
      {!hideHeader && (
        <div className="flex items-center justify-between">
          <div className="flex items-center gap-2">
            <h2 className="text-sm font-semibold tracking-tight text-slate-900">
              Filter Formasi
            </h2>
            {activeCount > 0 && (
              <span className="inline-flex h-5 min-w-5 items-center justify-center rounded-full bg-blue-600 px-1.5 text-[11px] font-semibold text-white tabular-nums">
                {activeCount}
              </span>
            )}
          </div>
          {activeCount > 0 && (
            <button
              type="button"
              onClick={onReset}
              className="inline-flex items-center gap-1 rounded-md px-2 py-1 text-[11px] font-medium text-slate-500 transition-colors hover:bg-slate-100 hover:text-slate-900 cursor-pointer"
            >
              <RotateCcw className="h-3 w-3" />
              Reset
            </button>
          )}
        </div>
      )}

      {/* Kategori CPNS / PPPK */}
      <section className="space-y-2">
        <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
          Kategori ASN
        </label>
        <div className="grid grid-cols-3 gap-1 rounded-xl border border-slate-200 bg-slate-100/80 p-1">
          {[
            { label: "Semua", value: "" },
            { label: "CPNS", value: "CPNS" },
            { label: "PPPK", value: "PPPK" },
          ].map((opt) => {
            const active = filters.kategori === opt.value;
            return (
              <button
                key={opt.label}
                type="button"
                onClick={() => onUpdate({ kategori: opt.value })}
                className={cn(
                  "rounded-lg py-1.5 text-xs font-medium transition-all cursor-pointer",
                  active
                    ? "bg-white text-slate-900 font-semibold shadow-xs"
                    : "text-slate-600 hover:text-slate-900"
                )}
              >
                {opt.label}
              </button>
            );
          })}
        </div>
      </section>

      {/* Pendidikan */}
      <section className="space-y-3 border-t border-slate-100 pt-4">
        <div className="space-y-2">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Jenjang Pendidikan
          </label>
          <div className="flex flex-wrap gap-1.5">
            {facets.jenjang.map((jenjang) => {
              const active = filters.jenjang === jenjang;
              return (
                <button
                  key={jenjang}
                  type="button"
                  onClick={() => onUpdate({ jenjang: active ? "" : jenjang })}
                  className={cn(
                    "rounded-lg border px-2.5 py-1 text-xs font-medium transition-all cursor-pointer",
                    active
                      ? "border-blue-600 bg-blue-600 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                  )}
                >
                  {jenjang}
                </button>
              );
            })}
          </div>
        </div>

        <div className="space-y-1.5">
          <label
            htmlFor="filter-jurusan"
            className="text-[11px] font-semibold uppercase tracking-wider text-slate-500"
          >
            Jurusan
          </label>
          <JurusanAutocomplete
            id="filter-jurusan"
            value={filters.jurusan}
            options={facets.jurusan}
            onChange={(val) => onUpdate({ jurusan: val })}
          />
        </div>
      </section>

      {/* Lokasi Penempatan */}
      <section className="space-y-3 border-t border-slate-100 pt-4">
        <div className="space-y-0.5">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Lokasi Penempatan
          </label>
          <p className="text-[11px] text-slate-500">
            Termasuk UPT kementerian &amp; PTN di kota pilihan.
          </p>
        </div>

        <div className="space-y-2">
          <SearchableSelect
            value={filters.provinsi}
            options={facets.provinsi}
            onChange={handleProvinsiChange}
            placeholder="Semua Provinsi"
            searchPlaceholder="Cari provinsi..."
            icon={<MapPin className="h-3.5 w-3.5" />}
          />

          <SearchableSelect
            value={filters.kota}
            options={availableKota}
            onChange={handleKotaChange}
            placeholder="Semua Kota / Kabupaten"
            searchPlaceholder="Cari kota/kabupaten..."
            icon={<MapPin className="h-3.5 w-3.5" />}
          />
        </div>

        <div className="flex items-start justify-between gap-3 rounded-xl border border-slate-200 bg-slate-50/80 p-3">
          <div className="space-y-0.5">
            <div className="flex items-center gap-1.5 text-xs font-medium text-slate-800">
              <Globe2 className="h-3.5 w-3.5 text-blue-600 shrink-0" />
              <span>Penempatan Nasional</span>
            </div>
            <p className="text-[11px] leading-relaxed text-slate-500">
              Sertakan formasi pusat / seluruh Indonesia.
            </p>
          </div>
          <Switch
            aria-label="Sertakan formasi penempatan seluruh Indonesia"
            checked={filters.include_nasional}
            onCheckedChange={(checked) =>
              onUpdate({ include_nasional: checked })
            }
          />
        </div>
      </section>

      {/* Instansi & Jenis Formasi */}
      <section className="space-y-3 border-t border-slate-100 pt-4">
        <div className="space-y-1.5">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Instansi
          </label>
          <SearchableSelect
            value={filters.instansi}
            options={facets.instansi}
            onChange={(val) => onUpdate({ instansi: val })}
            placeholder="Semua Instansi"
            searchPlaceholder="Cari kementerian / lembaga..."
            icon={<Building2 className="h-3.5 w-3.5" />}
          />
        </div>

        <div className="space-y-2">
          <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            Jenis Formasi
          </label>
          <div className="flex flex-wrap gap-1.5">
            {facets.jenis_formasi.map((jenis) => {
              const active = filters.jenis_formasi === jenis;
              return (
                <button
                  key={jenis}
                  type="button"
                  onClick={() =>
                    onUpdate({ jenis_formasi: active ? "" : jenis })
                  }
                  className={cn(
                    "rounded-lg border px-2.5 py-1 text-[11px] font-medium transition-all cursor-pointer",
                    active
                      ? "border-blue-600 bg-blue-600 text-white"
                      : "border-slate-200 bg-white text-slate-700 hover:border-slate-300 hover:bg-slate-50"
                  )}
                >
                  {jenis}
                </button>
              );
            })}
          </div>
        </div>
      </section>

      {/* Filter Gaji Minimum */}
      <section className="space-y-3 border-t border-slate-100 pt-4">
        <div className="flex items-center justify-between">
          <label className="flex items-center gap-1.5 text-[11px] font-semibold uppercase tracking-wider text-slate-500">
            <Wallet className="h-3.5 w-3.5" />
            Gaji Minimum
          </label>
          <span className="text-xs font-semibold text-blue-700 tabular-nums">
            {filters.gaji_min > 0
              ? `≥ ${formatRupiahCompact(filters.gaji_min)}`
              : "Semua"}
          </span>
        </div>

        <Slider
          min={0}
          max={16_000_000}
          step={500_000}
          value={[filters.gaji_min]}
          onValueChange={([val]) => onUpdate({ gaji_min: val })}
          aria-label="Batas minimum gaji"
        />

        <div className="grid grid-cols-4 gap-1.5">
          {SALARY_PRESETS.map((preset) => {
            const active = filters.gaji_min === preset.value;
            return (
              <button
                key={preset.label}
                type="button"
                onClick={() => onUpdate({ gaji_min: preset.value })}
                className={cn(
                  "rounded-lg border py-1 text-[11px] font-medium tabular-nums transition-all cursor-pointer",
                  active
                    ? "border-blue-600 bg-blue-50 text-blue-700 font-semibold"
                    : "border-slate-200 bg-white text-slate-600 hover:border-slate-300 hover:text-slate-900"
                )}
              >
                {preset.label}
              </button>
            );
          })}
        </div>
      </section>
    </div>
  );
}
