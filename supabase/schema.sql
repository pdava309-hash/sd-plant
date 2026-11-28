-- =============================================================================
-- LogiStock WMS — Skema Database PostgreSQL & Supabase
-- Jalankan seluruh script ini di Supabase Dashboard -> SQL Editor
-- =============================================================================

-- 1. Ekstensi UUID
CREATE EXTENSION IF NOT EXISTS "uuid-ossp";

-- 2. Tabel Profiles (Terhubung ke Supabase Auth)
CREATE TABLE IF NOT EXISTS public.profiles (
  id UUID PRIMARY KEY REFERENCES auth.users(id) ON DELETE CASCADE,
  email TEXT NOT NULL,
  full_name TEXT NOT NULL,
  role TEXT NOT NULL DEFAULT 'staff' CHECK (role IN ('admin', 'staff')),
  department TEXT DEFAULT 'Operasional Gudang',
  avatar_url TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 3. Tabel Categories (Master Kategori Material)
CREATE TABLE IF NOT EXISTS public.categories (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  code TEXT NOT NULL UNIQUE,
  name TEXT NOT NULL UNIQUE,
  description TEXT,
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 4. Tabel Materials (Master Data Material / Inventory Catalog)
CREATE TABLE IF NOT EXISTS public.materials (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  kode_sku TEXT NOT NULL UNIQUE,
  nama_material TEXT NOT NULL,
  category_id UUID REFERENCES public.categories(id) ON DELETE SET NULL,
  kategori TEXT NOT NULL,
  satuan TEXT NOT NULL CHECK (satuan IN ('pcs', 'kg', 'liter', 'meter', 'roll', 'box', 'set', 'unit')),
  stok_saat_ini NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (stok_saat_ini >= 0),
  stok_minimum NUMERIC(14, 2) NOT NULL DEFAULT 0 CHECK (stok_minimum >= 0),
  lokasi_rak TEXT NOT NULL,
  harga_satuan NUMERIC(16, 2) NOT NULL DEFAULT 0 CHECK (harga_satuan >= 0),
  foto_material TEXT,
  status TEXT NOT NULL DEFAULT 'Aktif' CHECK (status IN ('Aktif', 'Nonaktif')),
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  updated_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- 5. Tabel Stock Transactions (Riwayat Mutasi Masuk, Keluar, & Stock Opname)
CREATE TABLE IF NOT EXISTS public.stock_transactions (
  id UUID PRIMARY KEY DEFAULT uuid_generate_v4(),
  material_id UUID NOT NULL REFERENCES public.materials(id) ON DELETE RESTRICT,
  transaction_type TEXT NOT NULL CHECK (transaction_type IN ('in', 'out', 'adjustment')),
  quantity NUMERIC(14, 2) NOT NULL, -- Positif untuk masuk, negatif/positif sesuai arah untuk keluar/opname
  balance_before NUMERIC(14, 2) NOT NULL,
  balance_after NUMERIC(14, 2) NOT NULL CHECK (balance_after >= 0),
  reference_no TEXT NOT NULL,
  party_name TEXT NOT NULL, -- Nama Supplier (in), Divisi/Proyek Tujuan (out), atau Petugas Audit (adjustment)
  reason TEXT,              -- Wajib untuk Stock Opname: Rusak, Hilang, Selisih Hitung, Koreksi Sistem
  notes TEXT,
  transaction_date TIMESTAMPTZ NOT NULL DEFAULT NOW(),
  created_by UUID REFERENCES public.profiles(id) ON DELETE SET NULL,
  created_by_name TEXT NOT NULL DEFAULT 'Operator Gudang',
  created_at TIMESTAMPTZ NOT NULL DEFAULT NOW()
);

-- Indeks untuk performa query cepat pada tabel besar
CREATE INDEX IF NOT EXISTS idx_materials_sku ON public.materials(kode_sku);
CREATE INDEX IF NOT EXISTS idx_materials_kategori ON public.materials(kategori);
CREATE INDEX IF NOT EXISTS idx_materials_lokasi ON public.materials(lokasi_rak);
CREATE INDEX IF NOT EXISTS idx_transactions_material ON public.stock_transactions(material_id, transaction_date DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_date ON public.stock_transactions(transaction_date DESC);
CREATE INDEX IF NOT EXISTS idx_transactions_type ON public.stock_transactions(transaction_type);

-- =============================================================================
-- 6. Trigger Otomatis Pembuatan Profile Saat User Register
-- =============================================================================
CREATE OR REPLACE FUNCTION public.handle_new_user()
RETURNS TRIGGER AS $$
BEGIN
  INSERT INTO public.profiles (id, email, full_name, role)
  VALUES (
    NEW.id,
    NEW.email,
    COALESCE(NEW.raw_user_meta_data->>'full_name', split_part(NEW.email, '@', 1)),
    COALESCE(NEW.raw_user_meta_data->>'role', 'staff')
  )
  ON CONFLICT (id) DO NOTHING;
  RETURN NEW;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

DROP TRIGGER IF EXISTS on_auth_user_created ON auth.users;
CREATE TRIGGER on_auth_user_created
  AFTER INSERT ON auth.users
  FOR EACH ROW EXECUTE FUNCTION public.handle_new_user();

-- =============================================================================
-- 7. RPC Function Atomik: handle_stock_transaction
--    Mencegah race condition (FOR UPDATE lock) & menjamin stok tidak minus.
-- =============================================================================
CREATE OR REPLACE FUNCTION public.handle_stock_transaction(
  p_material_id UUID,
  p_type TEXT,
  p_quantity NUMERIC,
  p_reference_no TEXT,
  p_party_name TEXT,
  p_reason TEXT DEFAULT NULL,
  p_notes TEXT DEFAULT NULL,
  p_transaction_date TIMESTAMPTZ DEFAULT NOW()
)
RETURNS public.stock_transactions AS $$
DECLARE
  v_material public.materials%ROWTYPE;
  v_profile public.profiles%ROWTYPE;
  v_balance_before NUMERIC(14, 2);
  v_balance_after NUMERIC(14, 2);
  v_signed_qty NUMERIC(14, 2);
  v_tx public.stock_transactions%ROWTYPE;
  v_user_id UUID := auth.uid();
BEGIN
  -- Ambil profil user aktif
  SELECT * INTO v_profile FROM public.profiles WHERE id = v_user_id;

  -- Kunci baris material agar transaksi paralel dari beberapa HP tetap atomik
  SELECT * INTO v_material
  FROM public.materials
  WHERE id = p_material_id
  FOR UPDATE;

  IF NOT FOUND THEN
    RAISE EXCEPTION 'Material dengan ID % tidak ditemukan.', p_material_id;
  END IF;

  IF v_material.status <> 'Aktif' THEN
    RAISE EXCEPTION 'Material % berstatus Nonaktif dan tidak dapat ditransaksikan.', v_material.kode_sku;
  END IF;

  v_balance_before := v_material.stok_saat_ini;

  IF p_type = 'in' THEN
    IF p_quantity <= 0 THEN
      RAISE EXCEPTION 'Jumlah barang masuk harus lebih dari 0.';
    END IF;
    v_signed_qty := p_quantity;
    v_balance_after := v_balance_before + p_quantity;

  ELSIF p_type = 'out' THEN
    IF p_quantity <= 0 THEN
      RAISE EXCEPTION 'Jumlah barang keluar harus lebih dari 0.';
    END IF;
    IF p_quantity > v_balance_before THEN
      RAISE EXCEPTION 'Stok tidak mencukupi untuk SKU %. Diminta: %, Tersedia: %.',
        v_material.kode_sku, p_quantity, v_balance_before;
    END IF;
    v_signed_qty := -p_quantity;
    v_balance_after := v_balance_before - p_quantity;

  ELSIF p_type = 'adjustment' THEN
    -- Khusus Admin untuk Stock Opname
    IF v_profile.role IS DISTINCT FROM 'admin' THEN
      RAISE EXCEPTION 'Hanya Admin Gudang yang diizinkan melakukan Stock Opname.';
    END IF;
    IF p_reason IS NULL OR LENGTH(TRIM(p_reason)) = 0 THEN
      RAISE EXCEPTION 'Alasan penyesuaian wajib diisi untuk Stock Opname.';
    END IF;
    -- Untuk adjustment, p_quantity adalah nilai stok fisik baru
    IF p_quantity < 0 THEN
      RAISE EXCEPTION 'Stok fisik hasil opname tidak boleh bernilai negatif.';
    END IF;
    v_balance_after := p_quantity;
    v_signed_qty := v_balance_after - v_balance_before;

  ELSE
    RAISE EXCEPTION 'Jenis transaksi tidak valid: %', p_type;
  END IF;

  -- Update stok di tabel materials
  UPDATE public.materials
  SET
    stok_saat_ini = v_balance_after,
    updated_at = NOW()
  WHERE id = p_material_id;

  -- Catat mutasi ke tabel stock_transactions
  INSERT INTO public.stock_transactions (
    material_id,
    transaction_type,
    quantity,
    balance_before,
    balance_after,
    reference_no,
    party_name,
    reason,
    notes,
    transaction_date,
    created_by,
    created_by_name
  )
  VALUES (
    p_material_id,
    p_type,
    v_signed_qty,
    v_balance_before,
    v_balance_after,
    p_reference_no,
    p_party_name,
    p_reason,
    p_notes,
    COALESCE(p_transaction_date, NOW()),
    v_user_id,
    COALESCE(v_profile.full_name, 'Operator Gudang')
  )
  RETURNING * INTO v_tx;

  RETURN v_tx;
END;
$$ LANGUAGE plpgsql SECURITY DEFINER;

-- =============================================================================
-- 8. Row Level Security (RLS) Policies
-- =============================================================================
ALTER TABLE public.profiles ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.categories ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.materials ENABLE ROW LEVEL SECURITY;
ALTER TABLE public.stock_transactions ENABLE ROW LEVEL SECURITY;

-- Helper cek role admin
CREATE OR REPLACE FUNCTION public.is_admin()
RETURNS BOOLEAN AS $$
  SELECT EXISTS (
    SELECT 1 FROM public.profiles
    WHERE id = auth.uid() AND role = 'admin'
  );
$$ LANGUAGE sql SECURITY DEFINER STABLE;

-- Policies: profiles
CREATE POLICY "Authenticated users can read profiles"
  ON public.profiles FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Users can update own profile"
  ON public.profiles FOR UPDATE
  TO authenticated
  USING (auth.uid() = id)
  WITH CHECK (auth.uid() = id);

-- Policies: categories
CREATE POLICY "Authenticated users can read categories"
  ON public.categories FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admins can manage categories"
  ON public.categories FOR ALL
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

-- Policies: materials
CREATE POLICY "Authenticated users can read materials"
  ON public.materials FOR SELECT
  TO authenticated
  USING (true);

CREATE POLICY "Admins can insert materials"
  ON public.materials FOR INSERT
  TO authenticated
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins can update materials"
  ON public.materials FOR UPDATE
  TO authenticated
  USING (public.is_admin())
  WITH CHECK (public.is_admin());

CREATE POLICY "Admins can delete materials"
  ON public.materials FOR DELETE
  TO authenticated
  USING (public.is_admin());

-- Policies: stock_transactions (Append-only melalui RPC agar integritas ledger terjaga)
CREATE POLICY "Authenticated users can read stock_transactions"
  ON public.stock_transactions FOR SELECT
  TO authenticated
  USING (true);

-- =============================================================================
-- 9. Supabase Realtime & Storage Bucket (Foto Material)
-- =============================================================================
ALTER PUBLICATION supabase_realtime ADD TABLE public.materials;
ALTER PUBLICATION supabase_realtime ADD TABLE public.stock_transactions;

INSERT INTO storage.buckets (id, name, public)
VALUES ('material-photos', 'material-photos', true)
ON CONFLICT (id) DO NOTHING;

CREATE POLICY "Authenticated users can view material photos"
  ON storage.objects FOR SELECT
  TO public
  USING (bucket_id = 'material-photos');

CREATE POLICY "Admins can upload material photos"
  ON storage.objects FOR INSERT
  TO authenticated
  WITH CHECK (bucket_id = 'material-photos' AND public.is_admin());

-- =============================================================================
-- 10. Seed Data Awal Kategori
-- =============================================================================
INSERT INTO public.categories (code, name, description) VALUES
  ('CAT-BB', 'Bahan Baku', 'Material utama untuk proses produksi dan perakitan'),
  ('CAT-KM', 'Kemasan', 'Kardus, pallet, stretch film, dan material packing'),
  ('CAT-SP', 'Sparepart', 'Komponen pengganti mesin, bearing, seal, dan pelumas'),
  ('CAT-AK', 'Alat Kerja', 'Perkakas operasional, APD, dan peralatan gudang'),
  ('CAT-EL', 'Elektrikal', 'Kabel, MCB, sensor, dan komponen panel kontrol')
ON CONFLICT (code) DO NOTHING;
