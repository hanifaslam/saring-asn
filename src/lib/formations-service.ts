import fs from "node:fs";
import path from "node:path";
import zlib from "node:zlib";
import { LAST_UPDATED_ISO, SEED_FORMATIONS } from "@/data/formations-seed";
import { fuzzyScore } from "@/lib/fuzzy";
import { getSupabaseClient } from "@/lib/supabase";
import type {
  FilterFacets,
  Formation,
  FormationFilters,
  FormationRequirement,
  FormationsResponse,
} from "@/types/formation";

const JENJANG_ORDER = [
  "SMA",
  "SMK",
  "D-I",
  "D-II",
  "D-III",
  "D-IV",
  "S-1",
  "Profesi",
  "Spesialis",
  "Subspesialis",
  "S-2",
  "S-3",
];

interface IndexedFormation {
  item: Formation;
  instansiLower: string;
  jenisLower: string;
  jurusanLower: string[];
  searchBlob: string;
}

interface DatasetCache {
  indexed: IndexedFormation[];
  byId: Map<string, Formation>;
  persyaratanDict: Record<string, FormationRequirement>;
  uniqueJurusan: string[];
  facets: FilterFacets;
  lastUpdated: string;
  dataSource: "supabase" | "sscasn" | "local";
}

interface RawSnapshotFile {
  lastUpdated?: string;
  persyaratanDict?: Record<string, FormationRequirement>;
  data?: Formation[];
}

let cachedLocalDataset: DatasetCache | null = null;
let cachedSupabaseDataset: { cache: DatasetCache; expiresAt: number } | null = null;

function buildDatasetCache(
  items: Formation[],
  lastUpdated: string,
  dataSource: DatasetCache["dataSource"],
  persyaratanDict: Record<string, FormationRequirement> = {}
): DatasetCache {
  const indexed: IndexedFormation[] = new Array(items.length);
  const byId = new Map<string, Formation>();

  const jenjangSet = new Set<string>();
  const jurusanCounts = new Map<string, number>();
  const instansiCounts = new Map<string, number>();
  const jenisSet = new Set<string>();
  const provinsiSet = new Set<string>();
  const kotaMap = new Map<string, Set<string>>();
  const allKotaSet = new Set<string>();
  let maxGaji = 0;

  for (let i = 0; i < items.length; i++) {
    const item = items[i];
    byId.set(item.id, item);

    const instansiLower = item.instansi.toLowerCase();
    const jenisLower = item.jenis_formasi.toLowerCase();
    const jurusanLower = item.jurusan.map((j) => j.toLowerCase());
    const searchBlob = [
      item.jabatan,
      item.instansi,
      item.unit_penempatan,
      item.kota_tag ?? "",
      item.provinsi_tag ?? "",
      ...item.jurusan,
    ]
      .join(" ")
      .toLowerCase();

    indexed[i] = {
      item,
      instansiLower,
      jenisLower,
      jurusanLower,
      searchBlob,
    };

    for (const j of item.jenjang) jenjangSet.add(j);
    for (const jur of item.jurusan) {
      if (jur !== "Semua Jurusan" && jur !== "Sesuai Kualifikasi Jabatan") {
        jurusanCounts.set(jur, (jurusanCounts.get(jur) ?? 0) + 1);
      }
    }
    instansiCounts.set(item.instansi, (instansiCounts.get(item.instansi) ?? 0) + 1);
    jenisSet.add(item.jenis_formasi);
    if (item.gaji_max > maxGaji) maxGaji = item.gaji_max;

    if (item.provinsi_tag) {
      provinsiSet.add(item.provinsi_tag);
      let cities = kotaMap.get(item.provinsi_tag);
      if (!cities) {
        cities = new Set<string>();
        kotaMap.set(item.provinsi_tag, cities);
      }
      if (item.kota_tag) {
        cities.add(item.kota_tag);
        allKotaSet.add(item.kota_tag);
      }
    }
  }

  // Sort unique jurusan by frequency descending so top popular majors appear first in autocomplete
  const uniqueJurusanByFreq = Array.from(jurusanCounts.entries())
    .sort((a, b) => b[1] - a[1] || a[0].localeCompare(b[0], "id"))
    .map(([name]) => name);

  const kotaByProvinsi: Record<string, string[]> = {};
  for (const [prov, kotaSet] of kotaMap.entries()) {
    kotaByProvinsi[prov] = Array.from(kotaSet).sort((a, b) =>
      a.localeCompare(b, "id")
    );
  }

  const facets: FilterFacets = {
    jenjang: Array.from(jenjangSet).sort((a, b) => {
      const ia = JENJANG_ORDER.indexOf(a);
      const ib = JENJANG_ORDER.indexOf(b);
      return (ia === -1 ? 99 : ia) - (ib === -1 ? 99 : ib);
    }),
    // Send top 1,200 most common majors to client autocomplete (fast & compact; full 2,700+ still searched server-side)
    jurusan: uniqueJurusanByFreq.slice(0, 1200),
    instansi: Array.from(instansiCounts.keys()).sort((a, b) =>
      a.localeCompare(b, "id")
    ),
    jenis_formasi: Array.from(jenisSet).sort((a, b) => {
      if (a === "Umum") return -1;
      if (b === "Umum") return 1;
      return a.localeCompare(b, "id");
    }),
    provinsi: Array.from(provinsiSet).sort((a, b) => a.localeCompare(b, "id")),
    kotaByProvinsi,
    allKota: Array.from(allKotaSet).sort((a, b) => a.localeCompare(b, "id")),
    maxGaji,
  };

  return {
    indexed,
    byId,
    persyaratanDict,
    uniqueJurusan: uniqueJurusanByFreq,
    facets,
    lastUpdated,
    dataSource,
  };
}

function loadRealSnapshotOrSeed(): DatasetCache {
  if (cachedLocalDataset) return cachedLocalDataset;

  const gzPath = path.join(
    process.cwd(),
    "data",
    "formations-sscasn-2026.json.gz"
  );
  const jsonPath = path.join(
    process.cwd(),
    "data",
    "formations-sscasn-2026.json"
  );

  try {
    let rawText: string | null = null;
    if (fs.existsSync(gzPath)) {
      rawText = zlib.gunzipSync(fs.readFileSync(gzPath)).toString("utf-8");
    } else if (fs.existsSync(jsonPath)) {
      rawText = fs.readFileSync(jsonPath, "utf-8");
    }

    if (rawText) {
      const parsed = JSON.parse(rawText) as RawSnapshotFile;
      if (Array.isArray(parsed.data) && parsed.data.length > 0) {
        cachedLocalDataset = buildDatasetCache(
          parsed.data,
          parsed.lastUpdated ?? LAST_UPDATED_ISO,
          "sscasn",
          parsed.persyaratanDict ?? {}
        );
        return cachedLocalDataset;
      }
    }
  } catch (err) {
    console.error("[SaringASN] Gagal membaca snapshot SSCASN lokal:", err);
  }

  cachedLocalDataset = buildDatasetCache(
    SEED_FORMATIONS,
    LAST_UPDATED_ISO,
    "local"
  );
  return cachedLocalDataset;
}

async function loadDataset(): Promise<DatasetCache> {
  const supabase = getSupabaseClient();
  if (supabase) {
    if (cachedSupabaseDataset && Date.now() < cachedSupabaseDataset.expiresAt) {
      return cachedSupabaseDataset.cache;
    }
    try {
      const [{ data: rows, error }, { data: meta }] = await Promise.all([
        supabase.from("formations").select("*").limit(50000),
        supabase
          .from("sync_metadata")
          .select("last_synced_at")
          .eq("key", "formations_main")
          .maybeSingle(),
      ]);

      if (!error && rows && rows.length > 0) {
        const mapped = (rows as Formation[]).map((row) => ({
          ...row,
          rasio_persaingan:
            row.rasio_persaingan !== null && row.rasio_persaingan !== undefined
              ? Number(row.rasio_persaingan)
              : row.jumlah_pelamar !== null && row.kuota > 0
                ? Number((row.jumlah_pelamar / row.kuota).toFixed(2))
                : null,
        }));

        const latestUpdated =
          meta?.last_synced_at ??
          mapped.reduce(
            (latest, item) =>
              item.updated_at > latest ? item.updated_at : latest,
            mapped[0].updated_at
          );

        const cache = buildDatasetCache(mapped, latestUpdated, "supabase");
        cachedSupabaseDataset = {
          cache,
          expiresAt: Date.now() + 60_000,
        };
        return cache;
      }
    } catch {
      // Fallback safely to real SSCASN snapshot
    }
  }

  return loadRealSnapshotOrSeed();
}

export async function queryFormations(
  filters: FormationFilters
): Promise<FormationsResponse> {
  const dataset = await loadDataset();
  const { indexed, uniqueJurusan, lastUpdated, dataSource } = dataset;

  const q = filters.q.trim();
  const qLower = q.toLowerCase();
  const qTokens = qLower.split(/\s+/).filter(Boolean);
  const jurusanQuery = filters.jurusan.trim();
  const jurusanQueryLower = jurusanQuery.toLowerCase();
  const instansiLower = filters.instansi.toLowerCase();
  const jenisLower = filters.jenis_formasi.toLowerCase();

  // Pre-compute fuzzy matches against unique jurusan names ONCE (O(2700) instead of O(30000*8))
  let matchingJurusanScores: Map<string, number> | null = null;
  if (jurusanQuery) {
    matchingJurusanScores = new Map<string, number>();
    for (const jurName of uniqueJurusan) {
      const score = fuzzyScore(jurusanQuery, jurName);
      if (score >= 0.62) {
        matchingJurusanScores.set(jurName.toLowerCase(), score);
      }
    }
    matchingJurusanScores.set("semua jurusan", 0.72);
  }

  const scored: { item: Formation; relevanceScore: number }[] = [];

  for (let i = 0; i < indexed.length; i++) {
    const entry = indexed[i];
    const item = entry.item;

    // 1. Kategori (CPNS / PPPK)
    if (filters.kategori && item.kategori !== filters.kategori) continue;

    // 2. Jenjang
    if (filters.jenjang && !item.jenjang.includes(filters.jenjang)) continue;

    // 3. Instansi
    if (instansiLower && entry.instansiLower !== instansiLower) continue;

    // 4. Jenis Formasi
    if (jenisLower && entry.jenisLower !== jenisLower) continue;

    // 5. Smart Filter Provinsi / Kota + Toggle Penempatan Seluruh Indonesia
    if (filters.provinsi || filters.kota) {
      const matchesProvinsi =
        !filters.provinsi || item.provinsi_tag === filters.provinsi;
      const matchesKota = !filters.kota || item.kota_tag === filters.kota;
      const isExactRegionalMatch = matchesProvinsi && matchesKota;

      if (item.is_nasional) {
        if (!filters.include_nasional) continue;
      } else if (!isExactRegionalMatch) {
        continue;
      }
    } else if (!filters.include_nasional && item.is_nasional) {
      continue;
    }

    // 6. Filter Gaji Minimum
    if (filters.gaji_min > 0 && item.gaji_max < filters.gaji_min) continue;

    let relevanceScore = 0;

    // 7. Filter Jurusan (O(1) lookup on pre-computed fuzzy dictionary!)
    if (matchingJurusanScores) {
      let bestJurScore = 0;
      for (const jl of entry.jurusanLower) {
        const s = matchingJurusanScores.get(jl);
        if (s && s > bestJurScore) bestJurScore = s;
        else if (jl.includes(jurusanQueryLower) && 0.88 > bestJurScore) {
          bestJurScore = 0.88;
        }
      }
      if (bestJurScore < 0.62) continue;
      relevanceScore += bestJurScore * 2.0;
    }

    // 8. Keyword search (fast multi-token substring match on prebuilt searchBlob)
    if (qLower) {
      const exactPhrase = entry.searchBlob.includes(qLower);
      if (exactPhrase) {
        relevanceScore += 2.5;
      } else {
        const allTokensMatch = qTokens.every((tok) =>
          entry.searchBlob.includes(tok)
        );
        if (allTokensMatch) {
          relevanceScore += 2.0;
        } else {
          // Mild typo fallback on jabatan / instansi only
          const jScore = fuzzyScore(qLower, item.jabatan);
          if (jScore < 0.72) continue;
          relevanceScore += jScore * 1.5;
        }
      }
    }

    // Boost specific city matches above national fallback when user picked a city/province
    if ((filters.kota || filters.provinsi) && !item.is_nasional) {
      relevanceScore += 0.75;
    }

    scored.push({ item, relevanceScore });
  }

  // 9. Sorting
  scored.sort((a, b) => {
    switch (filters.sort) {
      case "gaji_desc":
        return (
          b.item.gaji_max - a.item.gaji_max ||
          b.item.gaji_min - a.item.gaji_min ||
          b.item.kuota - a.item.kuota
        );
      case "kuota_desc":
        return b.item.kuota - a.item.kuota || b.item.gaji_max - a.item.gaji_max;
      case "jurusan_sempit": {
        const countA =
          a.item.jurusan[0] === "Semua Jurusan" ||
          a.item.jurusan[0] === "Sesuai Kualifikasi Jabatan"
            ? 9999
            : a.item.jurusan.length;
        const countB =
          b.item.jurusan[0] === "Semua Jurusan" ||
          b.item.jurusan[0] === "Sesuai Kualifikasi Jabatan"
            ? 9999
            : b.item.jurusan.length;
        return (
          countA - countB ||
          b.item.kuota - a.item.kuota ||
          b.item.gaji_max - a.item.gaji_max
        );
      }
      case "rasio_asc": {
        const ra = a.item.rasio_persaingan;
        const rb = b.item.rasio_persaingan;
        if (ra === null && rb === null) return b.item.kuota - a.item.kuota;
        if (ra === null) return 1;
        if (rb === null) return -1;
        return ra - rb || b.item.kuota - a.item.kuota;
      }
      case "relevansi":
      default:
        return (
          b.relevanceScore - a.relevanceScore ||
          Number(a.item.is_nasional) - Number(b.item.is_nasional) ||
          b.item.gaji_max - a.item.gaji_max ||
          b.item.kuota - a.item.kuota
        );
    }
  });

  const total = scored.length;
  const limit = Math.max(1, Math.min(100, filters.limit || 20));
  const totalPages = Math.max(1, Math.ceil(total / limit));
  const page = Math.max(1, Math.min(totalPages, filters.page || 1));
  const start = (page - 1) * limit;
  const data = scored.slice(start, start + limit).map((e) => e.item);

  return {
    data,
    total,
    page,
    limit,
    totalPages,
    lastUpdated,
    dataSource,
  };
}

export async function getFilterFacets(): Promise<{
  facets: FilterFacets;
  lastUpdated: string;
  dataSource: "supabase" | "sscasn" | "local";
  totalFormations: number;
}> {
  const dataset = await loadDataset();
  return {
    facets: dataset.facets,
    lastUpdated: dataset.lastUpdated,
    dataSource: dataset.dataSource,
    totalFormations: dataset.indexed.length,
  };
}

export async function getFormationsByIds(ids: string[]): Promise<Formation[]> {
  if (!ids.length) return [];
  const dataset = await loadDataset();
  return ids
    .map((id) => dataset.byId.get(id))
    .filter((item): item is Formation => Boolean(item));
}

export async function getFormationRequirements(
  id: string
): Promise<FormationRequirement[]> {
  const dataset = await loadDataset();
  const formation = dataset.byId.get(id);
  if (!formation) return [];
  if (formation.persyaratan?.length) return formation.persyaratan;
  const ids = formation.persyaratan_ids ?? [];
  return ids
    .map((rid) => dataset.persyaratanDict[rid])
    .filter((item): item is FormationRequirement => Boolean(item));
}

export async function getDatasetForCVMatching() {
  return loadDataset();
}
