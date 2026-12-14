"""
SaringASN — Real SSCASN 2026 ETL Pipeline (Extract, Transform, Load)

Menarik data REAL dari API publik resmi SSCASN BKN 2026:
  - GET https://api-rekrutmen.bkn.go.id/portal/api/event
  - GET https://api-rekrutmen.bkn.go.id/portal/api/spf/{event_id}

Melakukan:
  1. Normalisasi jenjang pendidikan (SLTA -> SMA, Diploma IV -> D-IV, dst.)
  2. Normalisasi daftar jurusan dari `nama_pendidikan` (pecah `|`, bersihkan spasi & kode jenjang)
  3. Ekstraksi Smart Location (38 Provinsi, 514 Kota/Kabupaten + mapping PTN/RSUP/UPT)
  4. Simpan snapshot JSON ter-normalisasi ke `data/formations-sscasn-2026.json`
     dan/atau bulk upsert langsung ke Supabase PostgreSQL (`--push`).

Penggunaan:
  python etl/scraper.py                         # Scrape LIVE SSCASN 2026 -> data/formations-sscasn-2026.json
  python etl/scraper.py --push                  # Scrape LIVE SSCASN 2026 -> JSON + Supabase upsert
  python etl/scraper.py --demo                  # Uji cepat 3 sampel lokal tanpa internet
"""

from __future__ import annotations

import argparse
import gzip
import json
import os
import re
import time
import urllib.request
from datetime import datetime, timezone
from pathlib import Path
from typing import Any

from location_dict import extract_smart_location

SSCASN_API_BASE = "https://api-rekrutmen.bkn.go.id/portal/api"
DEFAULT_OUTPUT_PATH = Path(__file__).resolve().parent.parent / "data" / "formations-sscasn-2026.json.gz"

HTTP_HEADERS = {
    "User-Agent": "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/128.0.0.0 Safari/537.36",
    "Origin": "https://sscasn.bkn.go.id",
    "Referer": "https://sscasn.bkn.go.id/",
    "Accept": "application/json",
}

JENJANG_MAP: dict[str, str] = {
    "slta": "SMA",
    "slta/sma sederajat": "SMA",
    "slta kejuruan": "SMK",
    "slta keguruan": "SMA",
    "sma": "SMA",
    "smk": "SMK",
    "diploma i": "D-I",
    "diploma ii": "D-II",
    "diploma iii/sarjana muda": "D-III",
    "diploma iii": "D-III",
    "d-iii": "D-III",
    "d3": "D-III",
    "diploma iv": "D-IV",
    "d-iv": "D-IV",
    "d4": "D-IV",
    "s-1/sarjana": "S-1",
    "s-1": "S-1",
    "s1": "S-1",
    "sarjana": "S-1",
    "profesi": "Profesi",
    "spesialis": "Spesialis",
    "subspesialis": "Subspesialis",
    "s-2": "S-2",
    "s2": "S-2",
    "magister": "S-2",
    "s-3/doktor": "S-3",
    "s-3": "S-3",
    "s3": "S-3",
    "doktor": "S-3",
}

JENIS_FORMASI_MAP: dict[str, str] = {
    "umum": "Umum",
    "lulusan terbaik": "Cumlaude",
    "penyandang disabilitas": "Disabilitas",
    "putra/putri papua": "Putra/Putri Papua",
    "putra/putri kalimantan": "Putra/Putri Kalimantan",
    "diaspora": "Diaspora",
}

ACRONYM_TOKENS = {
    "IT", "TI", "SI", "AI", "DKV", "PWK", "PAUD", "PGSD", "PGMI", "PAI",
    "BK", "IPA", "IPS", "K3", "TKJ", "RPL", "PPLG", "TJKT", "AKL", "MPLB",
    "SDM", "TIK", "B3", "GIS", "SIG", "HAM", "HI", "PLB", "PJOK", "PPKN",
    "PPKn", "PNS", "ASN", "STR", "S1", "S2", "S3", "D3", "D4", "SMA", "SMK",
    "SLTA", "MAN", "MA", "KPP", "UPT", "RS", "RSUP", "IKN", "RI", "TV", "UI",
}

LOWER_WORDS = {"dan", "di", "ke", "dari", "pada", "untuk", "yang", "atau", "serta", "dalam", "dengan"}

TYPO_CORRECTIONS: dict[str, str] = {
    "akutansi": "Akuntansi",
    "teknik informatka": "Teknik Informatika",
    "tehnik informatika": "Teknik Informatika",
    "sistem infromasi": "Sistem Informasi",
    "ilmu kumputer": "Ilmu Komputer",
}

LEADING_DEGREE_RE = re.compile(
    r"^(?:S-?[123]|D-?(?:IV|III|II|I|4|3|2|1)|DIPLOMA\s+(?:IV|III|II|I)|"
    r"PROFESI|SPESIALIS|SUBSPESIALIS|SLTA(?:\s+KEJURUAN)?|SMK|SMA|PENDIDIKAN\s+PROFESI)\s+",
    re.IGNORECASE,
)


def smart_title_case(text: str) -> str:
    """Merapikan teks ALL CAPS dari SSCASN menjadi Title Case yang enak dibaca."""
    cleaned = re.sub(r"\s+", " ", text).strip()
    if not cleaned:
        return cleaned

    # Jika sudah mixed case (bukan ALL CAPS & bukan all lowercase), pertahankan
    letters = [c for c in cleaned if c.isalpha()]
    is_all_upper = letters and all(c.isupper() for c in letters)
    is_all_lower = letters and all(c.islower() for c in letters)
    if not is_all_upper and not is_all_lower:
        return cleaned

    words = cleaned.split(" ")
    out: list[str] = []
    for idx, word in enumerate(words):
        # Preserve hyphenated parts and slash parts
        parts = re.split(r"([/\-()])", word)
        rebuilt: list[str] = []
        for p in parts:
            if not p or p in "/-()":
                rebuilt.append(p)
                continue
            upper = p.upper()
            if upper in ACRONYM_TOKENS:
                rebuilt.append(upper)
            elif idx > 0 and p.lower() in LOWER_WORDS:
                rebuilt.append(p.lower())
            else:
                rebuilt.append(p.capitalize())
        out.append("".join(rebuilt))
    return " ".join(out)


def normalize_jenjang(raw_group: Any, jenis_pengadaan: str = "") -> list[str]:
    if not raw_group:
        if "guru" in jenis_pengadaan.lower():
            return ["S-1", "D-IV"]
        return ["S-1"]

    if isinstance(raw_group, list):
        tokens = [str(x) for x in raw_group]
    else:
        tokens = re.split(r"[|,;]", str(raw_group))

    cleaned: list[str] = []
    for tok in tokens:
        key = re.sub(r"\s+", " ", tok).strip().lower()
        if not key:
            continue
        mapped = JENJANG_MAP.get(key, smart_title_case(tok))
        if mapped and mapped not in cleaned:
            cleaned.append(mapped)
    return cleaned or ["S-1"]


def normalize_jurusan(raw_pend: Any, nama_jabatan: str = "", jenis_pengadaan: str = "") -> list[str]:
    if not raw_pend:
        # Untuk PPPK Guru Sekolah Rakyat, `nama_pendidikan` kosong — tampilkan bidang guru agar tetap informatif
        if "guru" in jenis_pengadaan.lower() and "-" in nama_jabatan:
            subject = nama_jabatan.split("-", 1)[1].strip()
            return [f"Pendidikan {smart_title_case(subject.replace('GURU ', '').replace('Guru ', ''))}"]
        return ["Sesuai Kualifikasi Jabatan"]

    if isinstance(raw_pend, list):
        parts = [str(x) for x in raw_pend]
    else:
        parts = re.split(r"[|;]", str(raw_pend))

    result: list[str] = []
    seen_lower: set[str] = set()
    for part in parts:
        text = re.sub(r"\s+", " ", part).strip()
        if not text:
            continue
        # Strip leading degree prefix (e.g., "S-1 TEKNIK INFORMATIKA" -> "TEKNIK INFORMATIKA")
        stripped = LEADING_DEGREE_RE.sub("", text).strip()
        if stripped:
            text = stripped
        lower = text.lower()
        if lower in TYPO_CORRECTIONS:
            clean_name = TYPO_CORRECTIONS[lower]
        else:
            clean_name = smart_title_case(text)
        key = clean_name.lower()
        if key not in seen_lower:
            seen_lower.add(key)
            result.append(clean_name)

    return result or ["Semua Jurusan"]


def normalize_jenis_formasi(raw_value: Any) -> str:
    raw = re.sub(r"\s+", " ", str(raw_value or "Umum")).strip()
    return JENIS_FORMASI_MAP.get(raw.lower(), smart_title_case(raw))


def normalize_kategori(jenis_pengadaan: str) -> str:
    jp = (jenis_pengadaan or "CPNS").strip().upper()
    return "PPPK" if "PPPK" in jp else "CPNS"


def clean_requirement_text(text: str) -> str:
    """Bersihkan tag HTML mentah (seperti <b>, <br>) dari teks persyaratan SSCASN."""
    s = re.sub(r"<br\s*/?>", "\n", str(text or ""), flags=re.IGNORECASE)
    s = re.sub(r"</?[^>]+>", "", s)
    s = s.replace("\r\n", "\n").replace("\r", "\n")
    s = re.sub(r"[ \t]+", " ", s)
    s = re.sub(r"\n{3,}", "\n\n", s)
    return s.strip()


def transform_sscasn_record(
    raw: dict[str, Any],
    synced_iso: str,
    persyaratan_dict: dict[str, dict[str, Any]] | None = None,
) -> dict[str, Any]:
    """Transformasi 1 record REAL dari `api-rekrutmen.bkn.go.id/portal/api/spf/{event_id}`."""
    instansi = re.sub(r"\s+", " ", str(raw.get("instansi") or "")).strip()
    raw_jabatan = str(raw.get("nama_jabatan") or raw.get("jabatan") or "").strip()
    jabatan = smart_title_case(raw_jabatan)
    unit = re.sub(r"\s+", " ", str(raw.get("lokasi_formasi") or raw.get("unit_penempatan") or "")).strip()
    jenis_pengadaan = str(raw.get("jenis_pengadaan") or raw.get("kategori") or "CPNS").strip()

    kuota = max(1, int(raw.get("jumlah") or raw.get("kuota") or 1))

    pelamar_raw = raw.get("jumlah_pelamar")
    jumlah_pelamar = int(pelamar_raw) if pelamar_raw is not None else None
    rasio = round(jumlah_pelamar / kuota, 2) if (jumlah_pelamar is not None and kuota > 0) else None

    gaji_min_raw = raw.get("penghasilan_min") if "penghasilan_min" in raw else raw.get("gaji_min")
    gaji_max_raw = raw.get("penghasilan_max") if "penghasilan_max" in raw else raw.get("gaji_max")
    gaji_min = max(0, int(gaji_min_raw)) if gaji_min_raw is not None else 0
    gaji_max = max(gaji_min, int(gaji_max_raw)) if gaji_max_raw is not None else gaji_min

    provinsi_tag, kota_tag, lokasi_source, is_nasional = extract_smart_location(unit, instansi)

    persyaratan_raw = raw.get("persyaratan")
    persyaratan_ids: list[str] = []
    if isinstance(persyaratan_raw, list):
        for req_item in persyaratan_raw:
            if not isinstance(req_item, dict):
                continue
            nama = clean_requirement_text(req_item.get("nama") or "")
            if not nama:
                continue
            rid = str(req_item.get("id") or f"req-{abs(hash(nama))}")
            mandatory = bool(req_item.get("mandatory", 1))
            if persyaratan_dict is not None and rid not in persyaratan_dict:
                persyaratan_dict[rid] = {"id": rid, "nama": nama, "mandatory": mandatory}
            if rid not in persyaratan_ids:
                persyaratan_ids.append(rid)

    persyaratan_count = len(persyaratan_ids)

    jobdesc_raw = raw.get("jobdesc")
    jobdesc = re.sub(r"\s+", " ", str(jobdesc_raw)).strip()[:450] if jobdesc_raw else None

    return {
        "id": str(raw["id"]),
        "instansi": instansi,
        "jabatan": jabatan,
        "unit_penempatan": unit or instansi,
        "jenjang": normalize_jenjang(raw.get("group_pendidikan") or raw.get("jenjang"), jenis_pengadaan),
        "jurusan": normalize_jurusan(raw.get("nama_pendidikan") or raw.get("jurusan"), raw_jabatan, jenis_pengadaan),
        "jenis_formasi": normalize_jenis_formasi(raw.get("jenis_formasi")),
        "kategori": normalize_kategori(jenis_pengadaan),
        "jenis_pengadaan": jenis_pengadaan,
        "nama_event": str(raw.get("nama_event") or "Seleksi CASN Nasional 2026"),
        "kuota": kuota,
        "jumlah_pelamar": jumlah_pelamar,
        "rasio_persaingan": rasio,
        "gaji_min": gaji_min,
        "gaji_max": gaji_max,
        "provinsi_tag": provinsi_tag,
        "kota_tag": kota_tag,
        "lokasi_source": lokasi_source,
        "is_nasional": is_nasional,
        "usia_min": int(raw["usia_min"]) if raw.get("usia_min") is not None else None,
        "usia_max": int(raw["usia_max"]) if raw.get("usia_max") is not None else None,
        "is_disabilitas": str(raw.get("is_disabilitas")) == "1",
        "is_butuh_str": str(raw.get("is_butuh_str")) == "1",
        "jobdesc": jobdesc,
        "persyaratan_count": persyaratan_count,
        "persyaratan_ids": persyaratan_ids,
        "updated_at": synced_iso,
    }


def fetch_json(url: str, timeout: int = 40) -> Any:
    req = urllib.request.Request(url, headers=HTTP_HEADERS)
    with urllib.request.urlopen(req, timeout=timeout) as resp:
        return json.loads(resp.read().decode("utf-8"))


def extract_live_sscasn(delay_sec: float = 0.8) -> tuple[list[dict[str, Any]], list[dict[str, Any]]]:
    """Menarik seluruh event & formasi REAL dari API resmi SSCASN 2026 dengan throttling sopan."""
    events_payload = fetch_json(f"{SSCASN_API_BASE}/event")
    events = events_payload.get("data", []) if isinstance(events_payload, dict) else []
    print(f"[SSCASN] Ditemukan {len(events)} event aktif 2026:")

    all_rows: list[dict[str, Any]] = []
    for idx, ev in enumerate(events):
        eid = ev.get("event_id")
        ename = ev.get("nama_event")
        if not eid:
            continue
        print(f"  -> Mengambil event: {ename} ({eid}) ...")
        spf_payload = fetch_json(f"{SSCASN_API_BASE}/spf/{eid}", timeout=60)
        rows = spf_payload.get("data", []) if isinstance(spf_payload, dict) else []
        print(f"     OK: {len(rows):,} formasi")
        all_rows.extend(rows)
        if idx < len(events) - 1:
            time.sleep(delay_sec)

    return events, all_rows


def load_to_supabase(records: list[dict[str, Any]], batch_size: int = 300) -> int:
    """Bulk upsert data bersih ke Supabase via PostgREST."""
    import httpx

    supabase_url = os.getenv("NEXT_PUBLIC_SUPABASE_URL", "").rstrip("/")
    service_key = os.getenv("SUPABASE_SERVICE_ROLE_KEY", "")

    if not supabase_url or not service_key:
        raise RuntimeError(
            "NEXT_PUBLIC_SUPABASE_URL dan SUPABASE_SERVICE_ROLE_KEY wajib diset untuk --push."
        )

    headers = {
        "apikey": service_key,
        "Authorization": f"Bearer {service_key}",
        "Content-Type": "application/json",
        "Prefer": "resolution=merge-duplicates,return=minimal",
    }

    # Filter fields matching SQL table `formations`
    sql_columns = {
        "id", "instansi", "jabatan", "unit_penempatan", "jenjang", "jurusan",
        "jenis_formasi", "kategori", "kuota", "jumlah_pelamar",
        "gaji_min", "gaji_max", "provinsi_tag", "kota_tag", "lokasi_source",
        "is_nasional", "updated_at",
    }

    endpoint = f"{supabase_url}/rest/v1/formations"
    total_loaded = 0

    with httpx.Client(timeout=45.0, headers=headers) as client:
        for i in range(0, len(records), batch_size):
            batch = [{k: row[k] for k in sql_columns if k in row} for row in records[i : i + batch_size]]
            res = client.post(endpoint, json=batch)
            res.raise_for_status()
            total_loaded += len(batch)

        meta_payload = {
            "key": "formations_main",
            "last_synced_at": datetime.now(timezone.utc).isoformat(),
            "total_records": total_loaded,
            "source_label": "SSCASN BKN 2026 (api-rekrutmen.bkn.go.id)",
        }
        client.post(f"{supabase_url}/rest/v1/sync_metadata", json=[meta_payload]).raise_for_status()

    return total_loaded


def main() -> None:
    parser = argparse.ArgumentParser(description="SaringASN Real SSCASN 2026 ETL Pipeline")
    parser.add_argument("--output", type=str, default=str(DEFAULT_OUTPUT_PATH), help="Output JSON snapshot path")
    parser.add_argument("--push", action="store_true", help="Upsert hasil ke Supabase")
    parser.add_argument("--demo", action="store_true", help="Uji cepat tanpa jaringan")
    args = parser.parse_args()

    try:
        from dotenv import load_dotenv
        load_dotenv()
    except ImportError:
        pass

    synced_iso = datetime.now(timezone.utc).isoformat()

    if args.demo:
        sample = {
            "id": "demo-bgn-01",
            "instansi": "Badan Gizi Nasional",
            "nama_jabatan": "PENELAAH TEKNIS KEBIJAKAN",
            "lokasi_formasi": "Badan Gizi Nasional | KPPG Kelas II Pemalang | Subbagian Tata Usaha",
            "group_pendidikan": "Diploma IV | S-1/Sarjana",
            "nama_pendidikan": "D-IV AKUNTANSI | S-1 TEKNIK INFORMATIKA | S-1 SISTEM INFORMASI",
            "jenis_formasi": "UMUM",
            "jenis_pengadaan": "CPNS",
            "nama_event": "Seleksi CASN Nasional 2026",
            "jumlah": 3,
            "penghasilan_min": 6360320,
            "penghasilan_max": 7700650,
        }
        print(json.dumps(transform_sscasn_record(sample, synced_iso), indent=2, ensure_ascii=False))
        return

    events, raw_rows = extract_live_sscasn()
    persyaratan_dict: dict[str, dict[str, Any]] = {}
    transformed = [
        transform_sscasn_record(row, synced_iso, persyaratan_dict)
        for row in raw_rows
    ]

    # Deduplicate by id
    deduped = list({item["id"]: item for item in transformed}.values())

    regional_count = sum(1 for r in deduped if not r["is_nasional"])
    national_count = len(deduped) - regional_count
    kota_tagged = sum(1 for r in deduped if r["kota_tag"])

    output_path = Path(args.output)
    output_path.parent.mkdir(parents=True, exist_ok=True)
    payload = {
        "source": "SSCASN BKN 2026 (https://api-rekrutmen.bkn.go.id)",
        "lastUpdated": synced_iso,
        "events": [{"id": e.get("event_id"), "nama": e.get("nama_event")} for e in events],
        "total": len(deduped),
        "persyaratanDict": persyaratan_dict,
        "data": deduped,
    }
    serialized = json.dumps(payload, ensure_ascii=False, separators=(",", ":")).encode("utf-8")
    if str(output_path).endswith(".gz"):
        output_path.write_bytes(gzip.compress(serialized, compresslevel=6))
    else:
        output_path.write_bytes(serialized)

    size_mb = output_path.stat().st_size / (1024 * 1024)
    print(f"\n[OK] Berhasil scrape & normalisasi {len(deduped):,} formasi REAL SSCASN 2026!")
    print(f"     - Smart Location Regional: {regional_count:,} ({regional_count/len(deduped)*100:.1f}%), Kota tagged: {kota_tagged:,}")
    print(f"     - Penempatan Nasional/Pusat: {national_count:,} ({national_count/len(deduped)*100:.1f}%)")
    print(f"     - Kamus Syarat Dokumen Unik: {len(persyaratan_dict):,} dokumen")
    print(f"     - Disimpan ke: {output_path} ({size_mb:.2f} MB)")

    if args.push:
        loaded = load_to_supabase(deduped)
        print(f"[OK] Bulk upsert {loaded:,} formasi ke Supabase selesai.")


if __name__ == "__main__":
    main()
