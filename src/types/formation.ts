export type CompetitionLevel = "rendah" | "sedang" | "tinggi" | "belum_rilis";

export type SortOption =
  | "relevansi"
  | "gaji_desc"
  | "kuota_desc"
  | "jurusan_sempit"
  | "rasio_asc";

export interface FormationRequirement {
  id: string;
  nama: string;
  mandatory: boolean;
}

export interface Formation {
  id: string;
  instansi: string;
  jabatan: string;
  unit_penempatan: string;
  jenjang: string[];
  jurusan: string[];
  jenis_formasi: string;
  kategori: "CPNS" | "PPPK";
  jenis_pengadaan?: string;
  nama_event?: string;
  kuota: number;
  jumlah_pelamar: number | null;
  rasio_persaingan: number | null;
  gaji_min: number;
  gaji_max: number;
  provinsi_tag: string | null;
  kota_tag: string | null;
  lokasi_source?: string | null;
  is_nasional: boolean;
  usia_min?: number | null;
  usia_max?: number | null;
  is_disabilitas?: boolean;
  is_butuh_str?: boolean;
  jobdesc?: string | null;
  persyaratan_count?: number;
  persyaratan_ids?: string[];
  persyaratan?: FormationRequirement[];
  updated_at: string;
}

export interface FormationFilters {
  q: string;
  jenjang: string;
  jurusan: string;
  instansi: string;
  jenis_formasi: string;
  kategori: string;
  provinsi: string;
  kota: string;
  include_nasional: boolean;
  gaji_min: number;
  sort: SortOption;
  page: number;
  limit: number;
}

export interface FilterFacets {
  jenjang: string[];
  jurusan: string[];
  instansi: string[];
  jenis_formasi: string[];
  provinsi: string[];
  kotaByProvinsi: Record<string, string[]>;
  allKota: string[];
  maxGaji: number;
}

export interface FormationsResponse {
  data: Formation[];
  total: number;
  page: number;
  limit: number;
  totalPages: number;
  lastUpdated: string;
  dataSource: "supabase" | "sscasn" | "local";
}

export const DEFAULT_FILTERS: FormationFilters = {
  q: "",
  jenjang: "",
  jurusan: "",
  instansi: "",
  jenis_formasi: "",
  kategori: "",
  provinsi: "",
  kota: "",
  include_nasional: true,
  gaji_min: 0,
  sort: "relevansi",
  page: 1,
  limit: 20,
};
