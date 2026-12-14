import mammoth from "mammoth";
import { extractText } from "unpdf";
import { getDatasetForCVMatching } from "@/lib/formations-service";
import { fuzzyScore } from "@/lib/fuzzy";
import type {
  CVAnalyzeResponse,
  CVMatchPreferences,
  CVProfile,
  CVRecommendation,
} from "@/types/cv";

// ============================================================================
// 1. Text Extraction (PDF, DOCX, TXT) — Processed strictly in memory
// ============================================================================

export async function extractTextFromCVFile(
  buffer: Buffer,
  fileName: string,
  mimeType: string
): Promise<string> {
  const lowerName = fileName.toLowerCase();

  if (lowerName.endsWith(".pdf") || mimeType === "application/pdf") {
    const result = await extractText(new Uint8Array(buffer), {
      mergePages: true,
    });
    const text = Array.isArray(result.text)
      ? result.text.join("\n")
      : String(result.text ?? "");
    return text.replace(/\u0000/g, " ").trim();
  }

  if (
    lowerName.endsWith(".docx") ||
    mimeType ===
      "application/vnd.openxmlformats-officedocument.wordprocessingml.document"
  ) {
    const result = await mammoth.extractRawText({ buffer });
    return (result.value ?? "").trim();
  }

  if (
    lowerName.endsWith(".txt") ||
    lowerName.endsWith(".md") ||
    mimeType.startsWith("text/")
  ) {
    return buffer.toString("utf-8").trim();
  }

  throw new Error(
    "Format file tidak didukung. Gunakan file PDF (.pdf), Word (.docx), atau teks (.txt)."
  );
}

// ============================================================================
// 2. Indonesian & English CV Profile Extraction
// ============================================================================

const JENJANG_RULES: { level: string; patterns: RegExp[] }[] = [
  {
    level: "S-3",
    patterns: [
      /\bs-?3\b/i,
      /\bdoktor(al)?\b/i,
      /\bph\.?d\b/i,
      /\bdoctor of\b/i,
    ],
  },
  {
    level: "S-2",
    patterns: [
      /\bs-?2\b/i,
      /\bmagister\b/i,
      /\bmaster(?:'s)?\s+(?:of|in|degree)\b/i,
      /\bm\.(?:kom|t|si|sc|pd|m|h|kes|ak|psi|eng|ba|hum|ag)\b/i,
      /\bmba\b/i,
    ],
  },
  {
    level: "Profesi",
    patterns: [
      /\bprofesi\s+(?:dokter|dokter gigi|apoteker|ners|bidan|guru|insinyur|psikolog|akuntan)\b/i,
      /\b(?:dr\.|drg\.|apt\.|ners|ns\.)\s+[a-z]/i,
      /\bpendidikan profesi\b/i,
      /\bppg\b/i,
    ],
  },
  {
    level: "D-IV",
    patterns: [
      /\bd-?(?:iv|4)\b/i,
      /\bdiploma\s+(?:iv|4|empat)\b/i,
      /\bsarjana terapan\b/i,
      /\bapplied\s+bachelor(?:'s)?\b/i,
      /\bbachelor(?:'s)?\s+of\s+applied\b/i,
      /\bs\.tr\.?[a-z]*\b/i,
    ],
  },
  {
    level: "S-1",
    patterns: [
      /\bs-?1\b/i,
      /\bsarjana(?!\s+terapan|\s+muda)\b/i,
      /\bbachelor(?:'s)?(?!\s+of\s+applied)\b/i,
      /\bundergraduate\b/i,
      /\bs\.(?:kom|t|e|h|pd|si|sos|psi|km|kep|p|pt|pi|hut|stat|farm|gz|hum|ip|ik|ak|ds|ked|kg)\b/i,
    ],
  },
  {
    level: "D-III",
    patterns: [
      /\bd-?(?:iii|3)\b/i,
      /\bdiploma\s+(?:iii|3|tiga)\b/i,
      /\bahli madya\b/i,
      /\bsarjana muda\b/i,
      /\ba\.md\.?[a-z]*\b/i,
      /\bassociate(?:'s)?\s+(?:degree\s+)?(?:of|in)\b/i,
      /\bassociate(?:'s)?\s+degree\b/i,
      /\b(?:a\.a\.s|a\.s|a\.a)\.\b/i,
    ],
  },
  {
    level: "SMK",
    patterns: [/\bsmk\b/i, /\bsekolah menengah kejuruan\b/i],
  },
  {
    level: "SMA",
    patterns: [/\bsma\b/i, /\bslta\b/i, /\bman\s+\d/i, /\bsekolah menengah atas\b/i],
  },
];

// Bilingual & degree-title mappings to canonical SSCASN jurusan names
const BILINGUAL_JURUSAN_HINTS: { pattern: RegExp; majors: string[] }[] = [
  {
    pattern: /\b(computer science|informatics|teknik informatika|informatika|s\.kom)\b/i,
    majors: ["Teknik Informatika", "Ilmu Komputer", "Informatika"],
  },
  {
    pattern: /\b(software engineering|rekayasa perangkat lunak)\b/i,
    majors: ["Rekayasa Perangkat Lunak", "Teknik Informatika"],
  },
  {
    pattern: /\b(information systems?|sistem informasi)\b/i,
    majors: ["Sistem Informasi", "Teknologi Informasi"],
  },
  {
    pattern: /\b(information technology|teknologi informasi)\b/i,
    majors: [
      "Teknologi Informasi",
      "Teknik Informatika",
      "Sistem Informasi",
      "Manajemen Informatika",
    ],
  },
  {
    pattern: /\b(data science|sains data|machine learning|artificial intelligence)\b/i,
    majors: ["Sains Data", "Statistika", "Teknik Informatika"],
  },
  {
    pattern: /\b(cyber\s?security|keamanan siber|persandian)\b/i,
    majors: ["Keamanan Siber", "Teknik Informatika"],
  },
  {
    pattern: /\b(statistics?|statistika|s\.stat)\b/i,
    majors: ["Statistika", "Matematika"],
  },
  {
    pattern: /\b(mathematics?|matematika)\b/i,
    majors: ["Matematika"],
  },
  {
    pattern: /\b(accounting|akuntansi|s\.ak)\b/i,
    majors: ["Akuntansi"],
  },
  {
    pattern: /\b(management|manajemen|s\.m\b)\b/i,
    majors: ["Manajemen"],
  },
  {
    pattern: /\b(economics?|ilmu ekonomi|ekonomi pembangunan|s\.e\b)\b/i,
    majors: ["Ilmu Ekonomi", "Ekonomi", "Ekonomi Pembangunan"],
  },
  {
    pattern: /\b(law|ilmu hukum|hukum|s\.h\b)\b/i,
    majors: ["Ilmu Hukum", "Hukum"],
  },
  {
    pattern: /\b(public administration|administrasi publik|administrasi negara)\b/i,
    majors: ["Administrasi Publik", "Ilmu Administrasi Negara"],
  },
  {
    pattern: /\b(business administration|administrasi bisnis|administrasi niaga)\b/i,
    majors: ["Administrasi Bisnis"],
  },
  {
    pattern: /\b(international relations|hubungan internasional)\b/i,
    majors: ["Hubungan Internasional"],
  },
  {
    pattern: /\b(communication|ilmu komunikasi|s\.i\.kom)\b/i,
    majors: ["Ilmu Komunikasi"],
  },
  {
    pattern: /\b(psychology|psikologi|s\.psi)\b/i,
    majors: ["Psikologi"],
  },
  {
    pattern: /\b(civil engineering|teknik sipil)\b/i,
    majors: ["Teknik Sipil"],
  },
  {
    pattern: /\b(electrical engineering|teknik elektro)\b/i,
    majors: ["Teknik Elektro"],
  },
  {
    pattern: /\b(industrial engineering|teknik industri)\b/i,
    majors: ["Teknik Industri"],
  },
  {
    pattern: /\b(mechanical engineering|teknik mesin)\b/i,
    majors: ["Teknik Mesin"],
  },
  {
    pattern: /\b(chemical engineering|teknik kimia)\b/i,
    majors: ["Teknik Kimia"],
  },
  {
    pattern: /\b(environmental engineering|teknik lingkungan)\b/i,
    majors: ["Teknik Lingkungan"],
  },
  {
    pattern: /\b(architecture|arsitektur)\b/i,
    majors: ["Arsitektur"],
  },
  {
    pattern: /\b(urban planning|perencanaan wilayah dan kota|pwk)\b/i,
    majors: ["Perencanaan Wilayah dan Kota"],
  },
  {
    pattern: /\b(geodesy|teknik geodesi|geomatika)\b/i,
    majors: ["Teknik Geodesi", "Geografi"],
  },
  {
    pattern: /\b(geography|geografi)\b/i,
    majors: ["Geografi"],
  },
  {
    pattern: /\b(medicine|kedokteran|profesi dokter|pendidikan dokter|dr\.)\b/i,
    majors: ["Dokter", "Pendidikan Dokter"],
  },
  {
    pattern: /\b(dentistry|kedokteran gigi|dokter gigi|drg\.)\b/i,
    majors: ["Dokter Gigi"],
  },
  {
    pattern: /\b(nursing|keperawatan|profesi ners|s\.kep|a\.md\.kep)\b/i,
    majors: ["Keperawatan", "Ners"],
  },
  {
    pattern: /\b(midwifery|kebidanan)\b/i,
    majors: ["Kebidanan"],
  },
  {
    pattern: /\b(pharmacy|farmasi|apoteker|s\.farm|apt\.)\b/i,
    majors: ["Apoteker", "Farmasi"],
  },
  {
    pattern: /\b(public health|kesehatan masyarakat|s\.km)\b/i,
    majors: ["Kesehatan Masyarakat"],
  },
  {
    pattern: /\b(nutrition|ilmu gizi|gizi|s\.gz)\b/i,
    majors: ["Gizi", "Ilmu Gizi"],
  },
  {
    pattern: /\b(forestry|kehutanan|s\.hut)\b/i,
    majors: ["Kehutanan", "Pengelolaan Hutan"],
  },
  {
    pattern: /\b(agriculture|agroteknologi|agribisnis|pertanian|s\.p\b)\b/i,
    majors: ["Pertanian", "Agroteknologi", "Agribisnis"],
  },
  {
    pattern: /\b(fisheries|perikanan|kelautan|s\.pi)\b/i,
    majors: ["Perikanan", "Ilmu Kelautan"],
  },
  {
    pattern: /\b(animal husbandry|peternakan|s\.pt)\b/i,
    majors: ["Peternakan"],
  },
  {
    pattern: /\b(veterinary|kedokteran hewan|drh\.)\b/i,
    majors: ["Dokter Hewan", "Kedokteran Hewan"],
  },
  {
    pattern: /\b(biology|biologi)\b/i,
    majors: ["Biologi"],
  },
  {
    pattern: /\b(chemistry|kimia)\b/i,
    majors: ["Kimia"],
  },
  {
    pattern: /\b(physics|fisika)\b/i,
    majors: ["Fisika"],
  },
  {
    pattern: /\b(english literature|sastra inggris|pendidikan bahasa inggris)\b/i,
    majors: ["Sastra Inggris", "Pendidikan Bahasa Inggris"],
  },
  {
    pattern: /\b(visual communication design|desain komunikasi visual|dkv)\b/i,
    majors: ["Desain Komunikasi Visual"],
  },
  {
    pattern: /\b(library science|ilmu perpustakaan|kearsipan)\b/i,
    majors: ["Ilmu Perpustakaan", "Kearsipan"],
  },
];

// Domain skill / competency groups mapped to keywords in real SSCASN jabatan & jobdesc
const SKILL_DOMAINS: {
  label: string;
  cvPattern: RegExp;
  formationKeywords: string[];
}[] = [
  {
    label: "Software & Web Development",
    cvPattern: /\b(react|next\.?js|typescript|javascript|node\.?js|laravel|golang|java|python|backend|frontend|full[\s-]?stack|software engineer|developer|rest api|git)\b/i,
    formationKeywords: ["pranata komputer", "sistem informasi", "perangkat lunak", "aplikasi", "teknologi informasi", "digital", "pengembangan sistem"],
  },
  {
    label: "Analisis Bisnis, Sistem & UI/UX",
    cvPattern: /\b(business analyst|product analyst|system analyst|requirements gathering|process mapping|erp|wms|fsd|prd|uat|user stories|wireframing|prototyping|ui\/ux|ux designer|figma)\b/i,
    formationKeywords: ["pranata komputer", "sistem informasi", "teknologi informasi", "penelaah teknis", "analisis", "pengembangan sistem", "perencanaan", "aplikasi", "data"],
  },
  {
    label: "Data, AI & Statistika",
    cvPattern: /\b(data analyst|data scien|machine learning|sql|tableau|power bi|pandas|spss|statistika|big data|analytics|excel)\b/i,
    formationKeywords: ["statistisi", "data", "analisis data", "pengolahan data", "informasi", "sains data", "survei"],
  },
  {
    label: "Jaringan & Keamanan Siber",
    cvPattern: /\b(cyber\s?security|penetration|soc|siem|network|cisco|mikrotik|linux|devops|docker|kubernetes|cloud|aws|gcp|firewall|infosec)\b/i,
    formationKeywords: ["keamanan siber", "sandi", "manggala informatika", "jaringan", "infrastruktur", "pranata komputer"],
  },
  {
    label: "Akuntansi, Keuangan & Pajak",
    cvPattern: /\b(akuntansi|accounting|laporan keuangan|pajak|perpajakan|brevet|sap|audit|buku besar|anggaran|budgeting|treasury|finance)\b/i,
    formationKeywords: ["keuangan", "anggaran", "pajak", "akuntansi", "pemeriksa", "auditor", "perbendaharaan", "penata kelola"],
  },
  {
    label: "Audit & Pengawasan",
    cvPattern: /\b(internal audit|external audit|auditor|kap|risk management|kepatuhan|compliance|governance|spi)\b/i,
    formationKeywords: ["auditor", "pemeriksa", "pengawasan", "inspektorat", "evaluasi", "akuntabilitas"],
  },
  {
    label: "Hukum & Regulasi",
    cvPattern: /\b(legal|hukum|kontrak|litigasi|peraturan|perundang|advokat|notaris|compliance|paralegal|peradilan)\b/i,
    formationKeywords: ["hukum", "peraturan", "kebijakan", "analis hukum", "jaksa", "peradilan", "regulasi"],
  },
  {
    label: "Kebijakan Publik & Administrasi",
    cvPattern: /\b(kebijakan publik|policy|administrasi|tata usaha|kesekretariatan|kearsipan|arsip|perencanaan|monitoring|evaluasi|pelaporan)\b/i,
    formationKeywords: ["kebijakan", "perencana", "penelaah teknis", "tata usaha", "arsiparis", "administrasi", "pelaporan"],
  },
  {
    label: "Medis & Klinis",
    cvPattern: /\b(klinis|igd|rawat inap|diagnosis|pasien|rumah sakit|puskesmas|dokter|koas|internship|acls|atls)\b/i,
    formationKeywords: ["dokter", "medis", "klinis", "pelayanan kesehatan", "rumah sakit", "pasien"],
  },
  {
    label: "Keperawatan & Kebidanan",
    cvPattern: /\b(perawat|asuhan keperawatan|icu|nicu|bidan|persalinan|btcls|ners|keperawatan)\b/i,
    formationKeywords: ["perawat", "keperawatan", "bidan", "kebidanan", "asuhan", "kesehatan"],
  },
  {
    label: "Farmasi & Laboratorium",
    cvPattern: /\b(apoteker|farmasi|obat|laboratorium|analis kesehatan|mikrobiologi|patologi|kimia klinik|kalibrasi)\b/i,
    formationKeywords: ["apoteker", "farmasi", "laboratorium", "pengujian", "obat", "kefarmasian"],
  },
  {
    label: "Kesehatan Masyarakat & Gizi",
    cvPattern: /\b(epidemiologi|promosi kesehatan|sanitasi|gizi|nutrisi|stunting|dietisien|kesehatan lingkungan|k3)\b/i,
    formationKeywords: ["epidemiolog", "kesehatan masyarakat", "nutrisionis", "gizi", "pemenuhan gizi", "sanitasi", "kesehatan lingkungan"],
  },
  {
    label: "Akademik, Riset & Pengajaran",
    cvPattern: /\b(dosen|pengajar|guru|mengajar|kurikulum|penelitian|research|publikasi|scopus|sinta|jurnal|tridharma|asisten dosen)\b/i,
    formationKeywords: ["dosen", "lektor", "asisten ahli", "guru", "pengajaran", "penelitian", "pendidikan", "tridharma", "widyaiswara"],
  },
  {
    label: "Kehutanan, Lingkungan & GIS",
    cvPattern: /\b(kehutanan|konservasi|gis|arcgis|qgis|pemetaan|drone|amdal|lingkungan hidup|ekologi|rehabilitasi hutan)\b/i,
    formationKeywords: ["kehutanan", "hutan", "konservasi", "ekosistem", "polisi kehutanan", "pengendali ekosistem", "lingkungan"],
  },
  {
    label: "Pertanian, Peternakan & Perikanan",
    cvPattern: /\b(pertanian|agronomi|penyuluh|budidaya|peternakan|perikanan|kelautan|akuakultur|karantina|pangan)\b/i,
    formationKeywords: ["pertanian", "perikanan", "kelautan", "peternakan", "karantina", "penyuluh", "pangan", "budidaya"],
  },
  {
    label: "Teknik Sipil, Konstruksi & Infrastruktur",
    cvPattern: /\b(autocad|revit|sap2000|etabs|rab|konstruksi|proyek|struktur|jalan|jembatan|pengairan|infrastruktur)\b/i,
    formationKeywords: ["teknik sipil", "konstruksi", "jalan", "pengairan", "bangunan", "infrastruktur", "penata ruang"],
  },
  {
    label: "Komunikasi, Desain & Humas",
    cvPattern: /\b(public relations|humas|copywriting|social media|content|figma|photoshop|illustrator|video editing|jurnalis|komunikasi)\b/i,
    formationKeywords: ["hubungan masyarakat", "humas", "komunikasi", "publikasi", "media", "informasi publik"],
  },
  {
    label: "SDM & Psikologi",
    cvPattern: /\b(human resource|hrd|recruitment|rekrutmen|asesmen|psikotes|pelatihan|training|people ops|talent)\b/i,
    formationKeywords: ["sumber daya manusia", "sdm", "kepegawaian", "psikolog", "asesor", "aparatur"],
  },
];

const GENERIC_SINGLE_WORD_MAJORS = new Set([
  "teknik",
  "ilmu",
  "pendidikan",
  "kesehatan",
  "sistem",
  "teknologi",
  "bahasa",
  "desain",
  "industri",
  "bisnis",
  "sosial",
  "seni",
]);

function extractEducationSection(text: string): string {
  const lines = text.split(/\r?\n/);
  const eduLines: string[] = [];
  let inEdu = false;
  let captured = 0;

  for (const line of lines) {
    const trimmed = line.trim();
    if (!trimmed) continue;

    if (
      /^(pendidikan|education|riwayat pendidikan|latar belakang pendidikan|academic background)\b/i.test(
        trimmed
      )
    ) {
      inEdu = true;
      eduLines.push(trimmed);
      continue;
    }

    if (
      inEdu &&
      /^(pengalaman|experience|work experience|additional experience|keahlian|skills|organisasi|sertifikasi|certifications|proyek|projects|leadership|awards|bahasa|languages|referensi)\b/i.test(
        trimmed
      )
    ) {
      inEdu = false;
      continue;
    }

    if (inEdu && captured < 18) {
      eduLines.push(trimmed);
      captured++;
    }
  }

  if (eduLines.length > 0) {
    return eduLines.join("\n");
  }

  // Fallback for PDF extractors that collapse newlines across headings
  const inlineMatch = text.match(
    /(?:^|[\s|•])(EDUCATION|PENDIDIKAN|RIWAYAT PENDIDIKAN)\b([\s\S]{0,600})/i
  );
  if (inlineMatch) {
    const tail = inlineMatch[2];
    const stop = tail.search(
      /\b(CERTIFICATIONS|EXPERIENCE|WORK EXPERIENCE|SKILLS|PROJECTS|LEADERSHIP|AWARDS|PENGALAMAN|SERTIFIKASI|KEAHLIAN|ORGANISASI)\b/i
    );
    return (stop > 0 ? tail.slice(0, stop) : tail).trim();
  }

  return "";
}

export async function extractCVProfileFromText(
  rawText: string,
  fileName?: string
): Promise<CVProfile> {
  const dataset = await getDatasetForCVMatching();
  const normalizedText = rawText.replace(/\s+/g, " ").trim();
  const eduSection = extractEducationSection(rawText);
  const eduPriorityText = eduSection || normalizedText;
  const headerText = normalizedText.slice(0, 1200);

  // 1. Detect Jenjang — prioritize matches found inside the Education section first!
  const eduJenjang: string[] = [];
  if (eduSection) {
    for (const rule of JENJANG_RULES) {
      if (rule.patterns.some((p) => p.test(eduSection))) {
        eduJenjang.push(rule.level);
      }
    }
  }

  const detectedJenjang =
    eduJenjang.length > 0
      ? eduJenjang
      : JENJANG_RULES.filter((rule) =>
          rule.patterns.some((p) => p.test(normalizedText))
        ).map((r) => r.level);

  // Keep highest relevant jenjang first (avoid matching SMA if user already has diploma/degree)
  const higherLevels = detectedJenjang.filter(
    (j) => !["SMA", "SMK"].includes(j)
  );
  const finalJenjang =
    higherLevels.length > 0
      ? higherLevels.slice(0, 2)
      : detectedJenjang.length > 0
        ? detectedJenjang.slice(0, 2)
        : [];

  // 2. Detect Jurusan (Majors)
  const majorScoreMap = new Map<string, number>();

  // 2a. Bilingual hints & degree titles
  for (const hint of BILINGUAL_JURUSAN_HINTS) {
    const inEdu = Boolean(eduSection && hint.pattern.test(eduSection));
    const inFull = inEdu || hint.pattern.test(normalizedText);
    if (inFull) {
      const weight = inEdu ? 4.5 : 1.5;
      for (const m of hint.majors) {
        majorScoreMap.set(m, (majorScoreMap.get(m) ?? 0) + weight);
      }
    }
  }

  // 2b. Direct match against top 450 real SSCASN 2026 majors (skipping generic 1-word terms)
  const eduLower = eduPriorityText.toLowerCase();
  const fullLower = normalizedText.toLowerCase();
  const topMajors = dataset.uniqueJurusan.slice(0, 450);

  for (const major of topMajors) {
    const mLower = major.toLowerCase();
    if (mLower.length < 5 || GENERIC_SINGLE_WORD_MAJORS.has(mLower)) continue;
    const escaped = mLower.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
    const regex = new RegExp(`(?<!\\w)${escaped}(?!\\w)`, "i");
    if (eduSection && regex.test(eduLower)) {
      majorScoreMap.set(major, (majorScoreMap.get(major) ?? 0) + 4.0);
    } else if (regex.test(fullLower)) {
      majorScoreMap.set(major, (majorScoreMap.get(major) ?? 0) + 1.2);
    }
  }

  const finalJurusan = Array.from(majorScoreMap.entries())
    .sort((a, b) => b[1] - a[1])
    .slice(0, 5)
    .map(([name]) => name);

  // 3. Detect Domicile (Kota & Provinsi) — check header/contact first, then full CV
  let detectedKota = "";
  let detectedProvinsi = "";

  const kotaToProv = new Map<string, string>();
  for (const [prov, cities] of Object.entries(dataset.facets.kotaByProvinsi)) {
    for (const c of cities) kotaToProv.set(c, prov);
  }

  // Build bare city names sorted longest first
  const cityChecks: { bare: string; full: string; prov: string }[] = [];
  for (const fullCity of dataset.facets.allKota) {
    const bare = fullCity
      .replace(/^(Kota|Kabupaten)\s+/i, "")
      .trim()
      .toLowerCase();
    if (bare.length >= 4 && !["baru", "batu", "pati", "kota"].includes(bare)) {
      cityChecks.push({
        bare,
        full: fullCity,
        prov: kotaToProv.get(fullCity) ?? "",
      });
    }
  }
  // Prefer "Kota X" over "Kabupaten X" when bare name matches
  cityChecks.sort(
    (a, b) =>
      b.bare.length - a.bare.length ||
      Number(b.full.startsWith("Kota ")) - Number(a.full.startsWith("Kota "))
  );

  const searchScopes = [
    normalizedText.slice(0, 450).toLowerCase(),
    headerText.toLowerCase(),
    fullLower,
  ];
  for (const scope of searchScopes) {
    if (detectedKota) break;
    let earliestIdx = Infinity;
    let bestCheck: { bare: string; full: string; prov: string } | null = null;
    for (const check of cityChecks) {
      const escaped = check.bare.replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      const m = new RegExp(`(?<!\\w)${escaped}(?!\\w)`, "i").exec(scope);
      if (m) {
        if (
          m.index < earliestIdx ||
          (m.index === earliestIdx &&
            bestCheck &&
            check.bare.length > bestCheck.bare.length)
        ) {
          earliestIdx = m.index;
          bestCheck = check;
        }
      }
    }
    if (bestCheck) {
      detectedKota = bestCheck.full;
      detectedProvinsi = bestCheck.prov;
    }
  }

  if (!detectedProvinsi) {
    for (const prov of dataset.facets.provinsi) {
      const escaped = prov
        .toLowerCase()
        .replace(/[.*+?^${}()|[\]\\]/g, "\\$&");
      if (new RegExp(`(?<!\\w)${escaped}(?!\\w)`, "i").test(fullLower)) {
        detectedProvinsi = prov;
        break;
      }
    }
  }

  // 4. Detect Domain Skills
  const detectedSkills: string[] = [];
  for (const domain of SKILL_DOMAINS) {
    if (domain.cvPattern.test(normalizedText)) {
      detectedSkills.push(domain.label);
    }
  }

  // 5. Detect STR (Surat Tanda Registrasi for Nakes)
  const hasStr = /\b(str aktif|surat tanda registrasi|\bstr\b.*seumur hidup|\bstr\b.*\d{4})/i.test(
    normalizedText
  );

  return {
    jenjang: finalJenjang,
    jurusan: finalJurusan,
    kota: detectedKota,
    provinsi: detectedProvinsi,
    skills: detectedSkills.slice(0, 6),
    hasStr,
    fileName,
    charCount: normalizedText.length,
  };
}

// ============================================================================
// 3. Fast Multi-Factor Recommendation Engine over 30,695 Real SSCASN Formations
// ============================================================================

export async function recommendFormationsForProfile(
  profile: CVProfile,
  preferences: CVMatchPreferences,
  limit = 20,
  offset = 0
): Promise<CVAnalyzeResponse> {
  const dataset = await getDatasetForCVMatching();
  const { indexed, uniqueJurusan, lastUpdated } = dataset;

  const profileJenjangSet = new Set(profile.jenjang);
  const hasJenjang = profileJenjangSet.size > 0;
  const hasJurusan = profile.jurusan.length > 0;

  // Pre-compute matching jurusan map once across all 2,700+ unique SSCASN majors
  const jurusanMatchLookup = new Map<string, { score: number; matchedFrom: string }>();
  if (hasJurusan) {
    for (const candidateMajor of uniqueJurusan) {
      const candLower = candidateMajor.toLowerCase();
      let best = 0;
      let matchedFrom = "";
      for (const userMajor of profile.jurusan) {
        const s = fuzzyScore(userMajor, candidateMajor);
        if (s > best) {
          best = s;
          matchedFrom = userMajor;
        }
      }
      if (best >= 0.78) {
        jurusanMatchLookup.set(candLower, { score: best, matchedFrom });
      }
    }
  }

  // Build active skill keyword buckets
  const activeSkillDomains = SKILL_DOMAINS.filter((d) =>
    profile.skills.includes(d.label)
  );
  // Also allow custom user-added skill tags directly as keywords
  const knownDomainLabels = new Set(SKILL_DOMAINS.map((d) => d.label));
  const customSkills = profile.skills
    .filter((s) => !knownDomainLabels.has(s) && s.trim().length >= 2)
    .map((s) => s.trim().toLowerCase());

  const scored: CVRecommendation[] = [];

  for (let i = 0; i < indexed.length; i++) {
    const entry = indexed[i];
    const item = entry.item;

    // Hard user preferences
    if (preferences.kategori && item.kategori !== preferences.kategori) {
      continue;
    }
    if (preferences.gajiMin > 0 && item.gaji_max < preferences.gajiMin) {
      continue;
    }

    // Strict location mode check
    const isKotaMatch = Boolean(profile.kota && item.kota_tag === profile.kota);
    const isProvMatch = Boolean(
      profile.provinsi && item.provinsi_tag === profile.provinsi
    );
    if (preferences.locationMode === "strict" && (profile.kota || profile.provinsi)) {
      if (profile.kota && !isKotaMatch) continue;
      if (!profile.kota && profile.provinsi && !isProvMatch) continue;
    }

    // 1. Jenjang score (max 30 pts) — strict administrative gate when user has jenjang
    const matchedJenjang = item.jenjang.filter((j) => profileJenjangSet.has(j));
    let jenjangPts = 0;
    if (hasJenjang) {
      if (matchedJenjang.length > 0) {
        jenjangPts = 30;
      } else {
        // In ASN selection, jenjang mismatch is disqualifying — skip!
        continue;
      }
    } else {
      jenjangPts = 15;
    }

    // 2. Jurusan score (max 42 pts)
    let bestJurusanScore = 0;
    const matchedJurusan: string[] = [];
    if (hasJurusan) {
      for (let j = 0; j < entry.jurusanLower.length; j++) {
        const jl = entry.jurusanLower[j];
        const hit = jurusanMatchLookup.get(jl);
        if (hit) {
          if (hit.score > bestJurusanScore) bestJurusanScore = hit.score;
          if (matchedJurusan.length < 3) {
            matchedJurusan.push(item.jurusan[j]);
          }
        }
      }
      if (bestJurusanScore === 0 && entry.jurusanLower.includes("semua jurusan")) {
        bestJurusanScore = 0.65;
        matchedJurusan.push("Semua Jurusan");
      }
    }
    const jurusanPts = hasJurusan ? bestJurusanScore * 42 : 20;

    // 3. Skill & Jobdesc relevance (max 18 pts)
    const matchedSkills: string[] = [];
    const jobText = `${item.jabatan} ${item.jobdesc ?? ""} ${item.instansi}`.toLowerCase();

    for (const domain of activeSkillDomains) {
      if (domain.formationKeywords.some((kw) => jobText.includes(kw))) {
        matchedSkills.push(domain.label);
      }
    }
    for (const kw of customSkills) {
      if (jobText.includes(kw)) {
        matchedSkills.push(kw);
      }
    }

    const totalSkillSignals = activeSkillDomains.length + customSkills.length;
    const skillPts =
      totalSkillSignals > 0
        ? Math.min(18, (matchedSkills.length / Math.min(3, totalSkillSignals)) * 18)
        : 8;

    // In ASN selection, jurusan qualification is a strict administrative requirement (hard gate)
    if (hasJurusan && bestJurusanScore === 0) {
      continue;
    }

    // 4. Location & Opportunity bonus (max 10 pts)
    let locationPts = 0;
    let locationMatch: CVRecommendation["locationMatch"] = "none";
    if (isKotaMatch) {
      locationMatch = "kota";
      locationPts = preferences.locationMode === "all" ? 4 : 10;
    } else if (isProvMatch) {
      locationMatch = "provinsi";
      locationPts = preferences.locationMode === "all" ? 3 : 7;
    } else if (item.is_nasional) {
      locationMatch = "nasional";
      locationPts = 4;
    } else if (!profile.kota && !profile.provinsi) {
      locationPts = 5;
    }

    // Small tie-breaker for quota availability & salary info
    const quotaBonus = item.kuota >= 10 ? 2 : item.kuota >= 3 ? 1 : 0;
    const rawTotal = Math.round(
      Math.min(99, jenjangPts + jurusanPts + skillPts + locationPts + quotaBonus)
    );

    if (rawTotal < 45) continue;

    // Build concise human-readable match reasons
    const reasons: string[] = [];
    if (matchedJenjang.length > 0) {
      reasons.push(`Jenjang ${matchedJenjang.join("/")} sesuai`);
    }
    if (matchedJurusan.length > 0) {
      reasons.push(`Jurusan ${matchedJurusan[0]} cocok`);
    }
    if (matchedSkills.length > 0) {
      reasons.push(`Relevan dengan ${matchedSkills[0]}`);
    }
    if (locationMatch === "kota" && item.kota_tag) {
      reasons.push(`Sesuai domisili ${item.kota_tag}`);
    } else if (locationMatch === "provinsi" && item.provinsi_tag) {
      reasons.push(`Satu provinsi (${item.provinsi_tag})`);
    } else if (locationMatch === "nasional") {
      reasons.push("Penempatan Nasional / Pusat");
    }

    scored.push({
      formation: item,
      score: rawTotal,
      matchedJenjang,
      matchedJurusan,
      matchedSkills: matchedSkills.slice(0, 3),
      locationMatch,
      reasons: reasons.slice(0, 4),
    });
  }

  // Sort results
  scored.sort((a, b) => {
    switch (preferences.sort) {
      case "gaji_desc":
        return (
          b.formation.gaji_max - a.formation.gaji_max ||
          b.score - a.score ||
          b.formation.kuota - a.formation.kuota
        );
      case "kuota_desc":
        return (
          b.formation.kuota - a.formation.kuota ||
          b.score - a.score ||
          b.formation.gaji_max - a.formation.gaji_max
        );
      case "jurusan_sempit": {
        const countA =
          a.formation.jurusan[0] === "Semua Jurusan" ||
          a.formation.jurusan[0] === "Sesuai Kualifikasi Jabatan"
            ? 9999
            : a.formation.jurusan.length;
        const countB =
          b.formation.jurusan[0] === "Semua Jurusan" ||
          b.formation.jurusan[0] === "Sesuai Kualifikasi Jabatan"
            ? 9999
            : b.formation.jurusan.length;
        return (
          countA - countB ||
          b.formation.kuota - a.formation.kuota ||
          b.score - a.score ||
          b.formation.gaji_max - a.formation.gaji_max
        );
      }
      case "score":
      default:
        return (
          b.score - a.score ||
          b.formation.gaji_max - a.formation.gaji_max ||
          b.formation.kuota - a.formation.kuota
        );
    }
  });

  const safeLimit = Math.max(1, Math.min(100, Math.floor(limit || 20)));
  const safeOffset = Math.max(0, Math.floor(offset || 0));
  const slice = scored.slice(safeOffset, safeOffset + safeLimit);

  return {
    profile,
    recommendations: slice,
    totalMatched: scored.length,
    offset: safeOffset,
    limit: safeLimit,
    hasMore: safeOffset + slice.length < scored.length,
    lastUpdated,
  };
}
