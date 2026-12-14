/**
 * Typo-tolerant fuzzy search utility for Indonesian academic majors (Jurusan),
 * agencies (Instansi), and job titles.
 */

const JURUSAN_ALIASES: Record<string, string[]> = {
  ti: ["Teknik Informatika", "Teknologi Informasi"],
  if: ["Teknik Informatika"],
  si: ["Sistem Informasi"],
  ilkom: ["Ilmu Komputer", "Ilmu Komunikasi"],
  dkv: ["Desain Komunikasi Visual"],
  hi: ["Hubungan Internasional"],
  pwk: ["Perencanaan Wilayah dan Kota"],
  kesmas: ["Kesehatan Masyarakat"],
  rpl: ["Rekayasa Perangkat Lunak"],
  tkj: ["Teknik Komputer dan Jaringan"],
  akutansi: ["Akuntansi"],
  informatka: ["Teknik Informatika"],
  hukum: ["Ilmu Hukum"],
  dokter: ["Profesi Dokter", "Profesi Dokter Gigi"],
  gizi: ["Ilmu Gizi", "Gizi"],
  ai: ["Kecerdasan Artifisial", "Sains Data"],
  ds: ["Sains Data"],
};

function normalizeText(value: string): string {
  return value
    .toLowerCase()
    .normalize("NFD")
    .replace(/[\u0300-\u036f]/g, "")
    .replace(/[^a-z0-9\s]/g, " ")
    .replace(/\s+/g, " ")
    .trim();
}

/**
 * Compute Levenshtein edit distance between two short strings.
 */
export function levenshteinDistance(a: string, b: string): number {
  if (a === b) return 0;
  if (!a.length) return b.length;
  if (!b.length) return a.length;

  const matrix: number[][] = Array.from({ length: a.length + 1 }, () =>
    new Array<number>(b.length + 1).fill(0)
  );

  for (let i = 0; i <= a.length; i++) matrix[i][0] = i;
  for (let j = 0; j <= b.length; j++) matrix[0][j] = j;

  for (let i = 1; i <= a.length; i++) {
    for (let j = 1; j <= b.length; j++) {
      const cost = a[i - 1] === b[j - 1] ? 0 : 1;
      matrix[i][j] = Math.min(
        matrix[i - 1][j] + 1,
        matrix[i][j - 1] + 1,
        matrix[i - 1][j - 1] + cost
      );
      // Damerau transposition
      if (
        i > 1 &&
        j > 1 &&
        a[i - 1] === b[j - 2] &&
        a[i - 2] === b[j - 1]
      ) {
        matrix[i][j] = Math.min(matrix[i][j], matrix[i - 2][j - 2] + cost);
      }
    }
  }

  return matrix[a.length][b.length];
}

/**
 * Returns similarity score between 0 and 1.
 * Higher score means closer match. Tolerates common typos and Indonesian abbreviations.
 */
export function fuzzyScore(query: string, candidate: string): number {
  const q = normalizeText(query);
  const c = normalizeText(candidate);

  if (!q) return 1;
  if (q === c) return 1;

  // Alias match (e.g., "TI" -> "Teknik Informatika")
  const aliasTargets = JURUSAN_ALIASES[q];
  if (aliasTargets?.some((t) => normalizeText(t) === c)) {
    return 0.96;
  }

  // Exact prefix or substring match
  if (c.startsWith(q)) return 0.94;
  if (c.includes(q)) return 0.88;

  // Token-level matching with typo tolerance
  const qTokens = q.split(" ").filter(Boolean);
  const cTokens = c.split(" ").filter(Boolean);

  if (!qTokens.length || !cTokens.length) return 0;

  let totalTokenScore = 0;
  for (const qt of qTokens) {
    let bestForToken = 0;
    for (const ct of cTokens) {
      if (ct === qt) {
        bestForToken = 1;
        break;
      }
      if (ct.startsWith(qt)) {
        bestForToken = Math.max(bestForToken, 0.9);
        continue;
      }
      if (qt.length >= 3 && ct.includes(qt)) {
        bestForToken = Math.max(bestForToken, 0.82);
        continue;
      }
      // Typo tolerance via edit distance
      if (qt.length >= 3 && ct.length >= 3) {
        const dist = levenshteinDistance(qt, ct);
        const maxLen = Math.max(qt.length, ct.length);
        const maxAllowedDist = maxLen >= 7 ? 2 : 1;
        if (dist <= maxAllowedDist) {
          const sim = 1 - dist / maxLen;
          bestForToken = Math.max(bestForToken, sim * 0.85);
        }
      }
    }
    totalTokenScore += bestForToken;
  }

  const avgTokenScore = totalTokenScore / qTokens.length;

  // Whole-string edit similarity for single/close typos
  const wholeDist = levenshteinDistance(q, c);
  const wholeMaxLen = Math.max(q.length, c.length);
  const wholeSim =
    wholeMaxLen >= 5 && wholeDist <= 2 ? (1 - wholeDist / wholeMaxLen) * 0.88 : 0;

  return Math.max(avgTokenScore, wholeSim);
}

export function fuzzyMatch(
  query: string,
  candidate: string,
  threshold = 0.62
): boolean {
  return fuzzyScore(query, candidate) >= threshold;
}

export function getFuzzySuggestions(
  query: string,
  options: string[],
  limit = 8
): { value: string; score: number }[] {
  const trimmed = query.trim();
  if (!trimmed) {
    return options.slice(0, limit).map((value) => ({ value, score: 1 }));
  }

  return options
    .map((value) => ({ value, score: fuzzyScore(trimmed, value) }))
    .filter((item) => item.score >= 0.55)
    .sort((a, b) => b.score - a.score || a.value.localeCompare(b.value, "id"))
    .slice(0, limit);
}
