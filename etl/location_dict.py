"""
Kamus Wilayah Indonesia (38 Provinsi, 514 Kota/Kabupaten dari wilayah.id / Kepmendagri)
+ Mapping Khusus Unit Kerja / UPT / PTN / RSUP untuk fitur Smart Filter Kota/Kabupaten SaringASN.
"""

from __future__ import annotations

import json
import re
from pathlib import Path
from typing import Optional, Tuple

_WILAYAH_FILE = Path(__file__).parent / "wilayah_indonesia.json"

# 38 Provinsi -> Ibu Kota Provinsi (untuk fallback saat unit hanya menyebut provinsi / Kanwil)
PROVINCES_CAPITAL: dict[str, str] = {
    "Aceh": "Kota Banda Aceh",
    "Sumatera Utara": "Kota Medan",
    "Sumatera Barat": "Kota Padang",
    "Riau": "Kota Pekanbaru",
    "Kepulauan Riau": "Kota Tanjungpinang",
    "Jambi": "Kota Jambi",
    "Sumatera Selatan": "Kota Palembang",
    "Kepulauan Bangka Belitung": "Kota Pangkalpinang",
    "Bengkulu": "Kota Bengkulu",
    "Lampung": "Kota Bandar Lampung",
    "DKI Jakarta": "Kota Administrasi Jakarta Pusat",
    "Banten": "Kota Serang",
    "Jawa Barat": "Kota Bandung",
    "Jawa Tengah": "Kota Semarang",
    "Daerah Istimewa Yogyakarta": "Kota Yogyakarta",
    "Jawa Timur": "Kota Surabaya",
    "Bali": "Kota Denpasar",
    "Nusa Tenggara Barat": "Kota Mataram",
    "Nusa Tenggara Timur": "Kota Kupang",
    "Kalimantan Barat": "Kota Pontianak",
    "Kalimantan Tengah": "Kota Palangka Raya",
    "Kalimantan Selatan": "Kota Banjarbaru",
    "Kalimantan Timur": "Kota Samarinda",
    "Kalimantan Utara": "Kabupaten Bulungan",
    "Sulawesi Utara": "Kota Manado",
    "Gorontalo": "Kota Gorontalo",
    "Sulawesi Tengah": "Kota Palu",
    "Sulawesi Barat": "Kabupaten Mamuju",
    "Sulawesi Selatan": "Kota Makassar",
    "Sulawesi Tenggara": "Kota Kendari",
    "Maluku": "Kota Ambon",
    "Maluku Utara": "Kota Tidore Kepulauan",
    "Papua": "Kota Jayapura",
    "Papua Barat": "Kabupaten Manokwari",
    "Papua Barat Daya": "Kota Sorong",
    "Papua Tengah": "Kabupaten Nabire",
    "Papua Pegunungan": "Kabupaten Jayawijaya",
    "Papua Selatan": "Kabupaten Merauke",
}

PROVINCE_DISPLAY_NORMALIZE: dict[str, str] = {
    "Daerah Istimewa Yogyakarta": "DI Yogyakarta",
}

CITY_DISPLAY_NORMALIZE: dict[str, str] = {
    "Kota Administrasi Jakarta Pusat": "Kota Jakarta Pusat",
    "Kota Administrasi Jakarta Utara": "Kota Jakarta Utara",
    "Kota Administrasi Jakarta Barat": "Kota Jakarta Barat",
    "Kota Administrasi Jakarta Selatan": "Kota Jakarta Selatan",
    "Kota Administrasi Jakarta Timur": "Kota Jakarta Timur",
    "Kabupaten Administrasi Kepulauan Seribu": "Kabupaten Kepulauan Seribu",
}

PROVINCE_ALIASES: dict[str, str] = {
    "dki jakarta": "DKI Jakarta",
    "daerah khusus ibukota jakarta": "DKI Jakarta",
    "di yogyakarta": "DI Yogyakarta",
    "d.i. yogyakarta": "DI Yogyakarta",
    "daerah istimewa yogyakarta": "DI Yogyakarta",
    "diy": "DI Yogyakarta",
    "jogja": "DI Yogyakarta",
    "jateng": "Jawa Tengah",
    "jabar": "Jawa Barat",
    "jatim": "Jawa Timur",
    "sumut": "Sumatera Utara",
    "sumbar": "Sumatera Barat",
    "sumsel": "Sumatera Selatan",
    "kepri": "Kepulauan Riau",
    "babel": "Kepulauan Bangka Belitung",
    "bangka belitung": "Kepulauan Bangka Belitung",
    "kalbar": "Kalimantan Barat",
    "kalteng": "Kalimantan Tengah",
    "kalsel": "Kalimantan Selatan",
    "kaltim": "Kalimantan Timur",
    "kaltara": "Kalimantan Utara",
    "sulut": "Sulawesi Utara",
    "sulteng": "Sulawesi Tengah",
    "sulsel": "Sulawesi Selatan",
    "sultra": "Sulawesi Tenggara",
    "sulbar": "Sulawesi Barat",
    "ntb": "Nusa Tenggara Barat",
    "ntt": "Nusa Tenggara Timur",
    "malut": "Maluku Utara",
    "nad": "Aceh",
}

# Mapping khusus nama PTN, RSUP, Poltekkes, UPT Kementerian & Kawasan Khusus
# Format: substring_lowercase -> (Provinsi, Kota/Kabupaten, Penjelasan singkat)
UPT_SPECIAL_MAPPING: dict[str, Tuple[str, str, str]] = {
    # --- PTN Utama (Kemendiktisaintek & Kemenag) ---
    "universitas indonesia": ("Jawa Barat", "Kota Depok", "Mapping PTN: Universitas Indonesia → Depok"),
    "universitas gadjah mada": ("DI Yogyakarta", "Kabupaten Sleman", "Mapping PTN: UGM → Kab. Sleman"),
    "institut teknologi bandung": ("Jawa Barat", "Kota Bandung", "Mapping PTN: ITB → Kota Bandung"),
    "institut pertanian bogor": ("Jawa Barat", "Kabupaten Bogor", "Mapping PTN: IPB → Kab. Bogor"),
    "ipb university": ("Jawa Barat", "Kabupaten Bogor", "Mapping PTN: IPB → Kab. Bogor"),
    "universitas diponegoro": ("Jawa Tengah", "Kota Semarang", "Mapping PTN: UNDIP → Kota Semarang"),
    "universitas negeri semarang": ("Jawa Tengah", "Kota Semarang", "Mapping PTN: UNNES → Kota Semarang"),
    "universitas airlangga": ("Jawa Timur", "Kota Surabaya", "Mapping PTN: UNAIR → Kota Surabaya"),
    "institut teknologi sepuluh nopember": ("Jawa Timur", "Kota Surabaya", "Mapping PTN: ITS → Kota Surabaya"),
    "universitas negeri surabaya": ("Jawa Timur", "Kota Surabaya", "Mapping PTN: UNESA → Kota Surabaya"),
    "universitas brawijaya": ("Jawa Timur", "Kota Malang", "Mapping PTN: UB → Kota Malang"),
    "universitas negeri malang": ("Jawa Timur", "Kota Malang", "Mapping PTN: UM → Kota Malang"),
    "universitas padjadjaran": ("Jawa Barat", "Kabupaten Sumedang", "Mapping PTN: UNPAD → Kab. Sumedang"),
    "universitas pendidikan indonesia": ("Jawa Barat", "Kota Bandung", "Mapping PTN: UPI → Kota Bandung"),
    "universitas sebelas maret": ("Jawa Tengah", "Kota Surakarta", "Mapping PTN: UNS → Kota Surakarta"),
    "universitas jenderal soedirman": ("Jawa Tengah", "Kabupaten Banyumas", "Mapping PTN: UNSOED → Kab. Banyumas"),
    "universitas negeri yogyakarta": ("DI Yogyakarta", "Kabupaten Sleman", "Mapping PTN: UNY → Kab. Sleman"),
    "universitas hasanuddin": ("Sulawesi Selatan", "Kota Makassar", "Mapping PTN: UNHAS → Kota Makassar"),
    "universitas negeri makassar": ("Sulawesi Selatan", "Kota Makassar", "Mapping PTN: UNM → Kota Makassar"),
    "universitas sumatera utara": ("Sumatera Utara", "Kota Medan", "Mapping PTN: USU → Kota Medan"),
    "universitas negeri medan": ("Sumatera Utara", "Kota Medan", "Mapping PTN: UNIMED → Kota Medan"),
    "universitas andalas": ("Sumatera Barat", "Kota Padang", "Mapping PTN: UNAND → Kota Padang"),
    "universitas negeri padang": ("Sumatera Barat", "Kota Padang", "Mapping PTN: UNP → Kota Padang"),
    "universitas sriwijaya": ("Sumatera Selatan", "Kota Palembang", "Mapping PTN: UNSRI → Kota Palembang"),
    "universitas udayana": ("Bali", "Kabupaten Badung", "Mapping PTN: UNUD → Kab. Badung"),
    "universitas pendidikan ganesha": ("Bali", "Kabupaten Buleleng", "Mapping PTN: UNDIKSHA → Kab. Buleleng"),
    "universitas syiah kuala": ("Aceh", "Kota Banda Aceh", "Mapping PTN: USK → Banda Aceh"),
    "universitas riau": ("Riau", "Kota Pekanbaru", "Mapping PTN: UNRI → Pekanbaru"),
    "universitas jambi": ("Jambi", "Kabupaten Muaro Jambi", "Mapping PTN: UNJA → Muaro Jambi"),
    "universitas bengkulu": ("Bengkulu", "Kota Bengkulu", "Mapping PTN: UNIB → Kota Bengkulu"),
    "universitas lampung": ("Lampung", "Kota Bandar Lampung", "Mapping PTN: UNILA → Bandar Lampung"),
    "institut teknologi sumatera": ("Lampung", "Kabupaten Lampung Selatan", "Mapping PTN: ITERA → Lampung Selatan"),
    "universitas sultan ageng tirtayasa": ("Banten", "Kota Serang", "Mapping PTN: UNTIRTA → Serang"),
    "universitas negeri jakarta": ("DKI Jakarta", "Kota Jakarta Timur", "Mapping PTN: UNJ → Jakarta Timur"),
    "upn veteran jakarta": ("DKI Jakarta", "Kota Jakarta Selatan", "Mapping PTN: UPNVJ → Jakarta Selatan"),
    "upn veteran yogyakarta": ("DI Yogyakarta", "Kabupaten Sleman", "Mapping PTN: UPNVY → Sleman"),
    "upn veteran jawa timur": ("Jawa Timur", "Kota Surabaya", "Mapping PTN: UPNVJT → Surabaya"),
    "universitas jember": ("Jawa Timur", "Kabupaten Jember", "Mapping PTN: UNEJ → Jember"),
    "universitas trunojoyo": ("Jawa Timur", "Kabupaten Bangkalan", "Mapping PTN: UTM → Bangkalan"),
    "universitas tanjungpura": ("Kalimantan Barat", "Kota Pontianak", "Mapping PTN: UNTAN → Pontianak"),
    "universitas lambung mangkurat": ("Kalimantan Selatan", "Kota Banjarmasin", "Mapping PTN: ULM → Banjarmasin"),
    "universitas mulawarman": ("Kalimantan Timur", "Kota Samarinda", "Mapping PTN: UNMUL → Samarinda"),
    "institut teknologi kalimantan": ("Kalimantan Timur", "Kota Balikpapan", "Mapping PTN: ITK → Balikpapan"),
    "universitas palangka raya": ("Kalimantan Tengah", "Kota Palangka Raya", "Mapping PTN: UPR → Palangka Raya"),
    "universitas borneo tarakan": ("Kalimantan Utara", "Kota Tarakan", "Mapping PTN: UBT → Tarakan"),
    "universitas sam ratulangi": ("Sulawesi Utara", "Kota Manado", "Mapping PTN: UNSRAT → Manado"),
    "universitas tadulako": ("Sulawesi Tengah", "Kota Palu", "Mapping PTN: UNTAD → Palu"),
    "universitas halu oleo": ("Sulawesi Tenggara", "Kota Kendari", "Mapping PTN: UHO → Kendari"),
    "universitas negeri gorontalo": ("Gorontalo", "Kota Gorontalo", "Mapping PTN: UNG → Gorontalo"),
    "universitas mataram": ("Nusa Tenggara Barat", "Kota Mataram", "Mapping PTN: UNRAM → Mataram"),
    "universitas nusa cendana": ("Nusa Tenggara Timur", "Kota Kupang", "Mapping PTN: UNDANA → Kupang"),
    "universitas pattimura": ("Maluku", "Kota Ambon", "Mapping PTN: UNPATTI → Ambon"),
    "universitas khairun": ("Maluku Utara", "Kota Ternate", "Mapping PTN: UNKHAIR → Ternate"),
    "universitas cenderawasih": ("Papua", "Kota Jayapura", "Mapping PTN: UNCEN → Jayapura"),
    "universitas papua": ("Papua Barat", "Kabupaten Manokwari", "Mapping PTN: UNIPA → Manokwari"),
    "universitas musamus": ("Papua Selatan", "Kabupaten Merauke", "Mapping PTN: UNMUS → Merauke"),
    "universitas terbuka": ("Banten", "Kota Tangerang Selatan", "Mapping PTN: UT → Tangerang Selatan"),
    "uin syarif hidayatullah": ("Banten", "Kota Tangerang Selatan", "Mapping PTKN: UIN Jakarta → Tangerang Selatan"),
    "uin sunan kalijaga": ("DI Yogyakarta", "Kabupaten Sleman", "Mapping PTKN: UIN Suka → Sleman"),
    "uin walisongo": ("Jawa Tengah", "Kota Semarang", "Mapping PTKN: UIN Walisongo → Semarang"),
    "uin sunan gunung djati": ("Jawa Barat", "Kota Bandung", "Mapping PTKN: UIN SGD → Bandung"),
    "uin sunan ampel": ("Jawa Timur", "Kota Surabaya", "Mapping PTKN: UINSA → Surabaya"),
    "uin maulana malik ibrahim": ("Jawa Timur", "Kota Malang", "Mapping PTKN: UIN Maliki → Malang"),
    "uin alauddin": ("Sulawesi Selatan", "Kabupaten Gowa", "Mapping PTKN: UIN Alauddin → Gowa"),
    "uin ar-raniry": ("Aceh", "Kota Banda Aceh", "Mapping PTKN: UIN Ar-Raniry → Banda Aceh"),
    "uin raden fatah": ("Sumatera Selatan", "Kota Palembang", "Mapping PTKN: UIN Raden Fatah → Palembang"),
    "uin imam bonjol": ("Sumatera Barat", "Kota Padang", "Mapping PTKN: UIN Imam Bonjol → Padang"),
    "uin raden intan": ("Lampung", "Kota Bandar Lampung", "Mapping PTKN: UIN Raden Intan → Bandar Lampung"),

    # --- RSUP & UPT Kesehatan Utama (Kemenkes) ---
    "dr. cipto mangunkusumo": ("DKI Jakarta", "Kota Jakarta Pusat", "Mapping RSUP: RSCM → Jakarta Pusat"),
    "rscm": ("DKI Jakarta", "Kota Jakarta Pusat", "Mapping RSUP: RSCM → Jakarta Pusat"),
    "rsup fatmawati": ("DKI Jakarta", "Kota Jakarta Selatan", "Mapping RSUP: Fatmawati → Jakarta Selatan"),
    "rsup persahabatan": ("DKI Jakarta", "Kota Jakarta Timur", "Mapping RSUP: Persahabatan → Jakarta Timur"),
    "kanker dharmais": ("DKI Jakarta", "Kota Jakarta Barat", "Mapping RS: Dharmais → Jakarta Barat"),
    "harapan kita": ("DKI Jakarta", "Kota Jakarta Barat", "Mapping RS: Harapan Kita → Jakarta Barat"),
    "sulianti saroso": ("DKI Jakarta", "Kota Jakarta Utara", "Mapping RSPI: Sulianti Saroso → Jakarta Utara"),
    "pon prof. dr. dr. mahar mardjono": ("DKI Jakarta", "Kota Jakarta Timur", "Mapping RS: RS PON → Jakarta Timur"),
    "pusat otak nasional": ("DKI Jakarta", "Kota Jakarta Timur", "Mapping RS: RS PON → Jakarta Timur"),
    "dr. kariadi": ("Jawa Tengah", "Kota Semarang", "Mapping RSUP: Dr. Kariadi → Kota Semarang"),
    "dr. soeradji tirtonegoro": ("Jawa Tengah", "Kabupaten Klaten", "Mapping RSUP: Soeradji Tirtonegoro → Klaten"),
    "prof. dr. r. soeharso": ("Jawa Tengah", "Kabupaten Sukoharjo", "Mapping RSO: Soeharso → Sukoharjo"),
    "dr. sardjito": ("DI Yogyakarta", "Kabupaten Sleman", "Mapping RSUP: Dr. Sardjito → Kab. Sleman"),
    "dr. hasan sadikin": ("Jawa Barat", "Kota Bandung", "Mapping RSUP: RSHS → Kota Bandung"),
    "mata cicendo": ("Jawa Barat", "Kota Bandung", "Mapping RS: Cicendo → Kota Bandung"),
    "dr. h. a. rotinsulu": ("Jawa Barat", "Kota Bandung", "Mapping RS: Rotinsulu → Kota Bandung"),
    "marzoeki mahdi": ("Jawa Barat", "Kota Bogor", "Mapping RS: Marzoeki Mahdi → Kota Bogor"),
    "prof. dr. i.g.n.g. ngoerah": ("Bali", "Kota Denpasar", "Mapping RSUP: Prof. Ngoerah → Denpasar"),
    "rsup sanglah": ("Bali", "Kota Denpasar", "Mapping RSUP: Sanglah → Denpasar"),
    "h. adam malik": ("Sumatera Utara", "Kota Medan", "Mapping RSUP: Adam Malik → Kota Medan"),
    "dr. m. djamil": ("Sumatera Barat", "Kota Padang", "Mapping RSUP: M. Djamil → Kota Padang"),
    "dr. mohammad hoesin": ("Sumatera Selatan", "Kota Palembang", "Mapping RSUP: RSMH → Kota Palembang"),
    "dr. wahidin sudirohusodo": ("Sulawesi Selatan", "Kota Makassar", "Mapping RSUP: Wahidin → Kota Makassar"),
    "dr. tadjuddin chalid": ("Sulawesi Selatan", "Kota Makassar", "Mapping RSUP: Tadjuddin Chalid → Kota Makassar"),
    "prof. dr. r. d. kandou": ("Sulawesi Utara", "Kota Manado", "Mapping RSUP: Kandou → Kota Manado"),
    "dr. johannes leimena": ("Maluku", "Kota Ambon", "Mapping RSUP: Leimena → Kota Ambon"),
    "dr. ben mboi": ("Nusa Tenggara Timur", "Kota Kupang", "Mapping RSUP: Ben Mboi → Kota Kupang"),
    "dr. sitanala": ("Banten", "Kota Tangerang", "Mapping RSUP: Sitanala → Kota Tangerang"),
    "dr. rivai abdullah": ("Sumatera Selatan", "Kabupaten Banyuasin", "Mapping RSUP: Rivai Abdullah → Banyuasin"),

    # --- UPT & Kawasan Khusus Lainnya ---
    "tpi semarang": ("Jawa Tengah", "Kota Semarang", "Ekstraksi UPT: TPI Semarang"),
    "kanwil jateng": ("Jawa Tengah", "Kota Semarang", "Mapping UPT: Kanwil Jateng → Semarang"),
    "pemali juana": ("Jawa Tengah", "Kota Semarang", "Mapping UPT: BBWS Pemali Juana → Semarang"),
    "ahmad yani": ("Jawa Tengah", "Kota Semarang", "Mapping UPT: Ahmad Yani → Semarang"),
    "soekarno-hatta": ("Banten", "Kota Tangerang", "Mapping UPT: Soekarno-Hatta → Kota Tangerang"),
    "ngurah rai": ("Bali", "Kabupaten Badung", "Mapping UPT: Ngurah Rai → Kab. Badung"),
    "sepinggan": ("Kalimantan Timur", "Kota Balikpapan", "Mapping UPT: Sepinggan → Balikpapan"),
    "ikn": ("Kalimantan Timur", "Kabupaten Penajam Paser Utara", "Mapping Unit: IKN → Penajam Paser Utara"),
    "ibu kota nusantara": ("Kalimantan Timur", "Kabupaten Penajam Paser Utara", "Mapping Unit: IKN → Penajam Paser Utara"),
    "kejaksaan agung jakarta": ("DKI Jakarta", "Kota Jakarta Selatan", "Mapping Unit: Kejaksaan Agung → Jakarta Selatan"),
    "senayan": ("DKI Jakarta", "Kota Jakarta Pusat", "Mapping Unit: Senayan → Jakarta Pusat"),
    "pejambon": ("DKI Jakarta", "Kota Jakarta Pusat", "Mapping Unit: Pejambon → Jakarta Pusat"),
    "cibinong": ("Jawa Barat", "Kabupaten Bogor", "Mapping Unit: Cibinong → Kab. Bogor"),
    "purwokerto": ("Jawa Tengah", "Kabupaten Banyumas", "Mapping Kota: Purwokerto → Kab. Banyumas"),
    "solo": ("Jawa Tengah", "Kota Surakarta", "Mapping Kota: Solo → Kota Surakarta"),
    "jogjakarta": ("DI Yogyakarta", "Kota Yogyakarta", "Mapping Kota: Jogjakarta → Kota Yogyakarta"),
}

# Nama kota/kabupaten pendek atau ambigu yang hanya dicocokkan bila ada prefix Kab./Kota/KPPG/Polres/dll.
AMBIGUOUS_BARE_NAMES = {
    "baru", "timur", "barat", "utara", "selatan", "tengah", "pusat",
    "jaya", "raya", "kota", "kabupaten", "lima", "puluh", "tiga",
    "dua", "satu", "empat", "enam", "sembilan", "sepuluh",
    "maluku", "papua", "bali", "riau", "jambi", "aceh", "banten",
    "lampung", "bengkulu", "gorontalo", "serang", "pati", "batu",
    "solok", "medan", "bandung", "semarang", "bekasi", "bogor", "tangerang",
    "malang", "kediri", "blitar", "madiun", "mojokerto", "pasuruan",
    "probolinggo", "cirebon", "sukabumi", "tasikmalaya", "magelang",
    "pekalongan", "tegal", "kupang", "bima", "sorong", "jayapura",
}

NATIONAL_PATTERNS = [
    r"seluruh\s+indonesia",
    r"seluruh\s+satuan\s+kerja",
    r"seluruh\s+wilayah",
    r"penempatan\s+nasional",
    r"\bunit\s+utama\b",
    r"\bunit\s+pusat\b",
    r"\bregional\s+(jawa|sumatera|kalimantan|sulawesi|bali|papua)",
    r"\binspektorat\s+utama\b",
    r"\bsekretariat\s+jenderal\b",
    r"\bdirektorat\s+jenderal\b",
    r"\bdeputi\s+bidang\b",
    r"\bpusat\s+data\s+dan\s+sistem\s+informasi\b",
    r"\bbiro\s+umum\b",
]


def _normalize_prov_display(prov: str) -> str:
    return PROVINCE_DISPLAY_NORMALIZE.get(prov, prov)


def _normalize_city_display(city: str) -> str:
    return CITY_DISPLAY_NORMALIZE.get(city, city)


def _load_wilayah_indexes():
    """
    Membangun index pencarian cepat dari 38 Provinsi & 514 Kabupaten/Kota:
    - exact_prefixed: 'kota semarang' / 'kabupaten semarang' / 'kab. semarang' -> (prov, city)
    - bare_city: 'pemalang' / 'penajam paser utara' / 'semarang' -> (prov, city)
      (Untuk nama yang punya versi Kota & Kabupaten sekaligus, bare name memprioritaskan Kota).
    """
    raw = json.loads(_WILAYAH_FILE.read_text(encoding="utf-8"))

    prefixed_map: dict[str, Tuple[str, str]] = {}
    bare_map: dict[str, Tuple[str, str]] = {}
    province_names: list[Tuple[str, str]] = []

    for entry in raw:
        prov = _normalize_prov_display(entry["provinsi"])
        province_names.append((entry["provinsi"].lower(), prov))
        if prov.lower() != entry["provinsi"].lower():
            province_names.append((prov.lower(), prov))

        for raw_city in entry["kota"]:
            city = _normalize_city_display(raw_city)
            lower_city = city.lower()

            # Exact full name (e.g. "kota semarang", "kabupaten banyumas")
            prefixed_map[lower_city] = (prov, city)
            if lower_city != raw_city.lower():
                prefixed_map[raw_city.lower()] = (prov, city)

            # Abbreviated forms: "kab. banyumas", "kab banyumas", "kota adm. jakarta pusat"
            if lower_city.startswith("kabupaten "):
                base = lower_city[len("kabupaten "):].strip()
                prefixed_map[f"kab. {base}"] = (prov, city)
                prefixed_map[f"kab {base}"] = (prov, city)
                # Bare name (only set if not already claimed by a Kota of the same name)
                if base not in bare_map and len(base) >= 4:
                    bare_map[base] = (prov, city)
            elif lower_city.startswith("kota "):
                base = lower_city[len("kota "):].strip()
                prefixed_map[f"kota {base}"] = (prov, city)
                # Kota takes precedence for bare name (e.g. "Semarang" -> "Kota Semarang")
                if len(base) >= 4:
                    bare_map[base] = (prov, city)

    # Sort keys longest-first and precompile combined regexes for speed on 30k+ rows!
    prefixed_keys = sorted(prefixed_map.keys(), key=len, reverse=True)
    bare_keys = sorted(
        [k for k in bare_map.keys() if k not in {"baru", "batu", "pati", "kota"}],
        key=len,
        reverse=True,
    )
    upt_keys = sorted(UPT_SPECIAL_MAPPING.keys(), key=len, reverse=True)

    prefixed_re = re.compile(
        r"(?<!\w)(" + "|".join(re.escape(k) for k in prefixed_keys) + r")(?!\w)"
    )
    bare_re = re.compile(
        r"(?<!\w)(" + "|".join(re.escape(k) for k in bare_keys) + r")(?!\w)"
    )
    upt_re = re.compile(
        "(" + "|".join(re.escape(k) for k in upt_keys) + ")"
    )

    prov_lookup: dict[str, str] = {}
    for k, v in province_names:
        prov_lookup[k] = v
    for k, v in PROVINCE_ALIASES.items():
        prov_lookup[k] = v
    prov_keys = sorted(prov_lookup.keys(), key=len, reverse=True)
    prov_re = re.compile(
        r"(?<!\w)(" + "|".join(re.escape(k) for k in prov_keys) + r")(?!\w)"
    )

    national_re = re.compile("|".join(NATIONAL_PATTERNS))

    return (
        prefixed_map,
        bare_map,
        prov_lookup,
        prefixed_re,
        bare_re,
        upt_re,
        prov_re,
        national_re,
    )


(
    _PREFIXED_MAP,
    _BARE_MAP,
    _PROV_LOOKUP,
    _PREFIXED_RE,
    _BARE_RE,
    _UPT_RE,
    _PROV_RE,
    _NATIONAL_RE,
) = _load_wilayah_indexes()


def extract_smart_location(
    unit_penempatan: str, instansi: str = ""
) -> Tuple[Optional[str], Optional[str], str, bool]:
    """
    Mengekstrak (provinsi_tag, kota_tag, lokasi_source, is_nasional)
    dari string `lokasi_formasi` / `unit_penempatan` SSCASN menggunakan
    kamus 38 Provinsi, 514 Kota/Kabupaten, dan mapping UPT/PTN/RSUP.
    """
    unit_clean = re.sub(r"\s+", " ", (unit_penempatan or "")).strip()
    unit_lower = unit_clean.lower()

    if not unit_lower:
        return (None, None, "Penempatan Nasional / Pusat", True)

    # 1. Explicit prefixed city/regency (e.g., "Kota Malang", "Kab. Temanggung", "Kabupaten Sleman")
    # Search from right-most / most specific segment first if pipe-separated
    segments = [seg.strip().lower() for seg in unit_clean.split("|") if seg.strip()]
    search_order = list(reversed(segments)) if len(segments) > 1 else [unit_lower]

    for seg in search_order:
        m = _PREFIXED_RE.search(seg)
        if m:
            prov, city = _PREFIXED_MAP[m.group(1)]
            return (prov, city, f"Ekstraksi Unit: {city}", False)

    # 2. Special UPT / PTN / RSUP mapping (e.g., UNDIP, UGM, RSUP Dr. Kariadi, TPI Semarang)
    m_upt = _UPT_RE.search(unit_lower)
    if m_upt:
        prov, city, source = UPT_SPECIAL_MAPPING[m_upt.group(1)]
        return (prov, city, source, False)

    # 3. Bare city/regency name in unit segments (e.g., "KPPG Kelas II Pemalang", "STAHN Jawa Dwipa Klaten")
    for seg in search_order:
        m_bare = _BARE_RE.search(seg)
        if m_bare:
            matched = m_bare.group(1)
            # Avoid matching generic province names like "jawa" or single-word ministry names
            prov, city = _BARE_MAP[matched]
            return (prov, city, f"Ekstraksi UPT: {city}", False)

    # 4. Explicit province name / alias (e.g., "Prov. DKI Jakarta", "Provinsi Kalimantan Tengah", "Kanwil Jateng")
    for seg in search_order:
        m_prov = _PROV_RE.search(seg)
        if m_prov:
            prov = _PROV_LOOKUP[m_prov.group(1)]
            raw_cap = PROVINCES_CAPITAL.get(
                "Daerah Istimewa Yogyakarta" if prov == "DI Yogyakarta" else prov
            )
            city = _normalize_city_display(raw_cap) if raw_cap else None
            # If unit is explicitly province-wide (e.g., "Prov. DKI Jakarta" or "Provinsi Kalimantan Tengah")
            if re.search(r"\bprov(\.|insi)?\b", seg):
                return (prov, city, f"Penempatan Provinsi: {prov}", False)
            return (prov, city, f"Unit Provinsi: {prov} → {city}", False)

    # 5. National / Central unit pattern or fallback
    if _NATIONAL_RE.search(unit_lower) or unit_lower == (instansi or "").lower().strip():
        return (None, None, "Penempatan Nasional / Pusat", True)

    # Default fallback for central ministry directorates / biro without regional tag
    return (None, None, "Penempatan Nasional / Pusat", True)
