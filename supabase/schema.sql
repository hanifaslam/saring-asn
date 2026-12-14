-- ============================================================================
-- SaringASN — Supabase PostgreSQL Schema & Indexing (MVP v1.0)
-- ============================================================================

-- Enable trigram extension for typo-tolerant search on text columns
create extension if not exists pg_trgm;

-- Main normalized formations table (sesuai PRD Seksi 4)
create table if not exists public.formations (
  id text primary key,
  instansi text not null,
  jabatan text not null,
  unit_penempatan text not null,
  jenjang text[] not null,          -- contoh: ['S-1', 'D-IV']
  jurusan text[] not null,          -- contoh: ['Teknik Informatika', 'Sistem Informasi']
  jenis_formasi text not null,      -- contoh: 'Umum', 'Cumlaude', 'Disabilitas'
  kategori text not null default 'CPNS', -- 'CPNS' atau 'PPPK'
  kuota int not null check (kuota > 0),
  jumlah_pelamar int check (jumlah_pelamar >= 0), -- nullable jika data pelamar belum rilis
  rasio_persaingan numeric generated always as (
    case
      when jumlah_pelamar is not null and kuota > 0
      then round((jumlah_pelamar::numeric / kuota::numeric), 2)
      else null
    end
  ) stored,
  gaji_min int not null check (gaji_min >= 0),
  gaji_max int not null check (gaji_max >= gaji_min),
  provinsi_tag text,                -- hasil ekstraksi smart location
  kota_tag text,                    -- hasil ekstraksi smart location
  lokasi_source text,               -- penjelasan singkat asal tag lokasi (misal: 'UPT: TPI Semarang')
  is_nasional boolean not null default false,
  updated_at timestamptz not null default now()
);

-- Metadata sinkronisasi ETL
create table if not exists public.sync_metadata (
  key text primary key,
  last_synced_at timestamptz not null default now(),
  total_records int not null default 0,
  source_label text not null default 'SSCASN 2026',
  notes text
);

-- ============================================================================
-- Indexing Multi-Kolom untuk Performa Query saat Trafik Tinggi
-- ============================================================================

-- Array containment indexes (filter jenjang & jurusan)
create index if not exists idx_formations_jenjang_gin
  on public.formations using gin (jenjang);

create index if not exists idx_formations_jurusan_gin
  on public.formations using gin (jurusan);

-- Smart location & jenis formasi filters
create index if not exists idx_formations_provinsi_kota
  on public.formations (provinsi_tag, kota_tag);

create index if not exists idx_formations_kota_tag
  on public.formations (kota_tag);

create index if not exists idx_formations_is_nasional
  on public.formations (is_nasional);

create index if not exists idx_formations_jenis_formasi
  on public.formations (jenis_formasi);

create index if not exists idx_formations_instansi
  on public.formations (instansi);

-- Sorting & numeric range indexes
create index if not exists idx_formations_gaji_min
  on public.formations (gaji_min desc);

create index if not exists idx_formations_gaji_max
  on public.formations (gaji_max desc);

create index if not exists idx_formations_kuota
  on public.formations (kuota desc);

create index if not exists idx_formations_rasio
  on public.formations (rasio_persaingan asc nulls last);

-- Trigram indexes for typo-tolerant search
create index if not exists idx_formations_jabatan_trgm
  on public.formations using gin (jabatan gin_trgm_ops);

create index if not exists idx_formations_instansi_trgm
  on public.formations using gin (instansi gin_trgm_ops);

create index if not exists idx_formations_unit_trgm
  on public.formations using gin (unit_penempatan gin_trgm_ops);

-- ============================================================================
-- Row Level Security (Publik Read-Only, Tanpa Login)
-- ============================================================================
alter table public.formations enable row level security;
alter table public.sync_metadata enable row level security;

drop policy if exists "Public read access on formations" on public.formations;
create policy "Public read access on formations"
  on public.formations
  for select
  to anon, authenticated
  using (true);

drop policy if exists "Public read access on sync_metadata" on public.sync_metadata;
create policy "Public read access on sync_metadata"
  on public.sync_metadata
  for select
  to anon, authenticated
  using (true);
