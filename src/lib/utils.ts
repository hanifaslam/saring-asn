import { clsx, type ClassValue } from "clsx";
import { twMerge } from "tailwind-merge";
import {
  DEFAULT_FILTERS,
  type CompetitionLevel,
  type FormationFilters,
  type SortOption,
} from "@/types/formation";

export function cn(...inputs: ClassValue[]) {
  return twMerge(clsx(inputs));
}

export function formatRupiah(value: number): string {
  return new Intl.NumberFormat("id-ID", {
    style: "currency",
    currency: "IDR",
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatRupiahCompact(value: number): string {
  if (value >= 1_000_000) {
    const jt = value / 1_000_000;
    const formatted = Number.isInteger(jt)
      ? jt.toString()
      : jt.toFixed(1).replace(".", ",");
    return `Rp ${formatted} jt`;
  }
  return formatRupiah(value);
}

export function formatSalaryRange(min: number, max: number): string {
  if ((!min || min <= 0) && (!max || max <= 0)) {
    return "Belum tercantum";
  }
  const minJt = (min / 1_000_000).toFixed(1).replace(".", ",").replace(/,0$/, "");
  const maxJt = (max / 1_000_000).toFixed(1).replace(".", ",").replace(/,0$/, "");
  if (minJt === maxJt) return `Rp ${minJt} jt`;
  return `Rp ${minJt} – ${maxJt} jt`;
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat("id-ID").format(value);
}

export function formatRatio(rasio: number | null): string {
  if (rasio === null || Number.isNaN(rasio)) return "Belum rilis";
  const rounded = rasio >= 10 ? Math.round(rasio) : Number(rasio.toFixed(1));
  return `1 : ${formatNumber(rounded)}`;
}

export interface CompetitionMeta {
  level: CompetitionLevel;
  label: string;
  description: string;
  badgeClass: string;
  dotClass: string;
  barClass: string;
  barPercent: number;
}

export function getCompetitionInfo(rasio: number | null): CompetitionMeta {
  if (rasio === null || Number.isNaN(rasio)) {
    return {
      level: "belum_rilis",
      label: "Belum rilis",
      description: "Jumlah pelamar dari sumber resmi belum tersedia",
      badgeClass: "bg-slate-100 text-slate-600 border-slate-200",
      dotClass: "bg-slate-400",
      barClass: "bg-slate-300",
      barPercent: 0,
    };
  }

  if (rasio <= 15) {
    return {
      level: "rendah",
      label: "Keketatan Rendah",
      description: "Peluang relatif tinggi (≤ 1 : 15)",
      badgeClass: "bg-sky-50 text-sky-700 border-sky-200",
      dotClass: "bg-sky-500",
      barClass: "bg-sky-500",
      barPercent: Math.max(14, Math.min(35, (rasio / 15) * 35)),
    };
  }

  if (rasio <= 40) {
    return {
      level: "sedang",
      label: "Keketatan Sedang",
      description: "Persaingan moderat (1 : 16 – 1 : 40)",
      badgeClass: "bg-amber-50 text-amber-800 border-amber-200",
      dotClass: "bg-amber-500",
      barClass: "bg-amber-500",
      barPercent: Math.max(40, Math.min(70, 35 + ((rasio - 15) / 25) * 35)),
    };
  }

  return {
    level: "tinggi",
    label: "Keketatan Tinggi",
    description: "Persaingan sangat ketat (> 1 : 40)",
    badgeClass: "bg-rose-50 text-rose-700 border-rose-200",
    dotClass: "bg-rose-500",
    barClass: "bg-rose-500",
    barPercent: Math.max(
      75,
      Math.min(100, 70 + Math.min(30, ((rasio - 40) / 60) * 30))
    ),
  };
}

export function formatUpdatedWIB(isoString: string): string {
  try {
    const date = new Date(isoString);
    const months = [
      "Jan", "Feb", "Mar", "Apr", "Mei", "Jun",
      "Jul", "Agu", "Sep", "Okt", "Nov", "Des",
    ];
    // Convert UTC to WIB (UTC+7)
    const wibMs = date.getTime() + 7 * 60 * 60 * 1000;
    const wib = new Date(wibMs);
    const day = wib.getUTCDate();
    const month = months[wib.getUTCMonth()];
    const year = wib.getUTCFullYear();
    const hours = String(wib.getUTCHours()).padStart(2, "0");
    const minutes = String(wib.getUTCMinutes()).padStart(2, "0");
    return `${day} ${month} ${year}, ${hours}:${minutes} WIB`;
  } catch {
    return "14 Des 2026, 09:00 WIB";
  }
}

const VALID_SORTS: SortOption[] = [
  "relevansi",
  "gaji_desc",
  "kuota_desc",
  "jurusan_sempit",
  "rasio_asc",
];

const VALID_PAGE_SIZES = [10, 20, 50, 100];

export function searchParamsToFilters(
  params: URLSearchParams
): FormationFilters {
  const rawSort = params.get("sort") as SortOption | null;
  const sort: SortOption =
    rawSort && VALID_SORTS.includes(rawSort) ? rawSort : "relevansi";

  const gajiMin = Number(params.get("gajiMin") ?? "0");
  const page = Number(params.get("page") ?? "1");
  const rawLimit = Number(params.get("limit") ?? String(DEFAULT_FILTERS.limit));
  const limit = VALID_PAGE_SIZES.includes(rawLimit)
    ? rawLimit
    : DEFAULT_FILTERS.limit;
  const rawNasional = params.get("nasional");

  return {
    q: params.get("q") ?? "",
    jenjang: params.get("jenjang") ?? "",
    jurusan: params.get("jurusan") ?? "",
    instansi: params.get("instansi") ?? "",
    jenis_formasi: params.get("jenis") ?? "",
    kategori: params.get("kategori") ?? "",
    provinsi: params.get("provinsi") ?? "",
    kota: params.get("kota") ?? "",
    include_nasional: rawNasional === null ? true : rawNasional !== "false",
    gaji_min: Number.isFinite(gajiMin) && gajiMin > 0 ? gajiMin : 0,
    sort,
    page: Number.isFinite(page) && page >= 1 ? Math.floor(page) : 1,
    limit,
  };
}

export function filtersToSearchParams(
  filters: FormationFilters
): URLSearchParams {
  const params = new URLSearchParams();
  if (filters.q.trim()) params.set("q", filters.q.trim());
  if (filters.jenjang) params.set("jenjang", filters.jenjang);
  if (filters.jurusan.trim()) params.set("jurusan", filters.jurusan.trim());
  if (filters.instansi) params.set("instansi", filters.instansi);
  if (filters.jenis_formasi) params.set("jenis", filters.jenis_formasi);
  if (filters.kategori) params.set("kategori", filters.kategori);
  if (filters.provinsi) params.set("provinsi", filters.provinsi);
  if (filters.kota) params.set("kota", filters.kota);
  if (!filters.include_nasional) params.set("nasional", "false");
  if (filters.gaji_min > 0) params.set("gajiMin", String(filters.gaji_min));
  if (filters.sort !== "relevansi") params.set("sort", filters.sort);
  if (filters.limit && filters.limit !== DEFAULT_FILTERS.limit) {
    params.set("limit", String(filters.limit));
  }
  if (filters.page > 1) params.set("page", String(filters.page));
  return params;
}

export function countActiveFilters(filters: FormationFilters): number {
  let count = 0;
  if (filters.jenjang) count++;
  if (filters.jurusan.trim()) count++;
  if (filters.instansi) count++;
  if (filters.jenis_formasi) count++;
  if (filters.kategori) count++;
  if (filters.provinsi) count++;
  if (filters.kota) count++;
  if (!filters.include_nasional) count++;
  if (filters.gaji_min > 0) count++;
  return count;
}
