import { getSupabaseClient, isSupabaseConfigured } from './client';
import type {
  BatchTransactionPayload,
  Material,
  OpnamePayload,
  Profile,
  StockTransaction,
  UserRole,
} from '../../types/database';
import { ROLE_LABEL } from '../roles';

const STORAGE_KEYS = {
  MATERIALS: 'logistock_wms_materials_v2',
  TRANSACTIONS: 'logistock_wms_transactions_v2',
  PROFILES: 'logistock_wms_profiles_v1',
  SESSION: 'logistock_wms_session_v1',
};

export const DEMO_PROFILES: Profile[] = [
  {
    id: 'usr-admin-01',
    email: 'hesti.admin@logistock.id',
    full_name: 'Hesti Wulandari',
    role: 'admin',
    department: 'Manajer Operasional Gudang',
    avatar_url: '/src/assets/images/avatar_warehouse_admin_1795842679149.jpg',
    created_at: '2026-01-10T08:00:00Z',
  },
  {
    id: 'usr-staff-01',
    email: 'bima.operator@logistock.id',
    full_name: 'Bima Pratama',
    role: 'staff',
    department: 'Operator Lapangan — Zona A & B',
    avatar_url: null,
    created_at: '2026-02-14T08:00:00Z',
  },
  {
    id: 'usr-karyawan-01',
    email: 'rina.karyawan@logistock.id',
    full_name: 'Rina Maharani',
    role: 'karyawan',
    department: 'Produksi — Line A',
    avatar_url: null,
    created_at: '2026-03-02T08:00:00Z',
  },
];

function hoursAgoISO(hours: number): string {
  return new Date(Date.now() - hours * 3600 * 1000).toISOString();
}

function daysAgoISO(days: number, hourOffset = 10): string {
  const d = new Date();
  d.setDate(d.getDate() - days);
  d.setHours(hourOffset, 15, 0, 0);
  return d.toISOString();
}

const SEED_MATERIALS: Material[] = [
  {
    id: 'mat-01',
    qcode: 'QC-BB-1001',
    nama_material: 'Baut Baja Hex M12 x 50mm (SUS304)',
    deskripsi: 'Baut hex baja stainless SUS304 ukuran M12 x 50mm untuk perakitan struktur',
    satuan: 'pcs',
    stok_saat_ini: 1450,
    stok_minimum: 500,
    harga_satuan: 4800,
    foto_material: '/src/assets/images/material_steel_bolts_1795842680220.jpg',
    status: 'Aktif',
    created_at: daysAgoISO(30),
    updated_at: hoursAgoISO(3),
  },
  {
    id: 'mat-02',
    qcode: 'QC-KM-2004',
    nama_material: 'Kardus Packing Double Wall 60x40x40cm',
    deskripsi: 'Kardus packing double wall 60x40x40cm untuk pengiriman barang berat',
    satuan: 'pcs',
    stok_saat_ini: 85,
    stok_minimum: 150,
    harga_satuan: 18500,
    foto_material: '/src/assets/images/material_cardboard_boxes_1795842680562.jpg',
    status: 'Aktif',
    created_at: daysAgoISO(28),
    updated_at: hoursAgoISO(5),
  },
  {
    id: 'mat-03',
    qcode: 'QC-SP-3012',
    nama_material: 'Oli Hidrolik ISO VG 46 (Jerigen 20L)',
    deskripsi: 'Oli hidrolik ISO VG 46 kemasan jerigen 20 liter untuk mesin press',
    satuan: 'liter',
    stok_saat_ini: 40,
    stok_minimum: 60,
    harga_satuan: 58000,
    foto_material: '/src/assets/images/material_hydraulic_oil_1795842680483.jpg',
    status: 'Aktif',
    created_at: daysAgoISO(25),
    updated_at: hoursAgoISO(2),
  },
  {
    id: 'mat-04',
    qcode: 'QC-BB-1008',
    nama_material: 'Plat Besi Mild Steel 2mm (120x240cm)',
    deskripsi: 'Plat besi mild steel tebal 2mm ukuran 120x240cm untuk fabrikasi',
    satuan: 'pcs',
    stok_saat_ini: 64,
    stok_minimum: 25,
    harga_satuan: 465000,
    foto_material: null,
    status: 'Aktif',
    created_at: daysAgoISO(24),
    updated_at: daysAgoISO(1),
  },
  {
    id: 'mat-05',
    qcode: 'QC-KM-2011',
    nama_material: 'Stretch Film Wrapping 50cm x 300m',
    deskripsi: 'Stretch film lebar 50cm panjang 300m untuk wrapping pallet',
    satuan: 'roll',
    stok_saat_ini: 0,
    stok_minimum: 20,
    harga_satuan: 74000,
    foto_material: null,
    status: 'Aktif',
    created_at: daysAgoISO(20),
    updated_at: hoursAgoISO(6),
  },
  {
    id: 'mat-06',
    qcode: 'QC-SP-3025',
    nama_material: 'Bearing SKF 6205-2RS Deep Groove',
    deskripsi: 'Bearing SKF 6205-2RS deep groove untuk perawatan mesin',
    satuan: 'pcs',
    stok_saat_ini: 112,
    stok_minimum: 40,
    harga_satuan: 89000,
    foto_material: null,
    status: 'Aktif',
    created_at: daysAgoISO(19),
    updated_at: daysAgoISO(2),
  },
  {
    id: 'mat-07',
    qcode: 'QC-EL-5002',
    nama_material: 'Kabel NYYHY 3x2.5mm Supreme (Roll 50m)',
    deskripsi: 'Kabel NYYHY 3x2.5mm Supreme roll 50m untuk instalasi panel',
    satuan: 'meter',
    stok_saat_ini: 350,
    stok_minimum: 200,
    harga_satuan: 21500,
    foto_material: null,
    status: 'Aktif',
    created_at: daysAgoISO(18),
    updated_at: daysAgoISO(3),
  },
  {
    id: 'mat-08',
    qcode: 'QC-AK-4003',
    nama_material: 'Sarung Tangan Kerja Katun Nitril',
    deskripsi: 'Sarung tangan kerja katun nitril untuk APD operator',
    satuan: 'pcs',
    stok_saat_ini: 24,
    stok_minimum: 50,
    harga_satuan: 14500,
    foto_material: null,
    status: 'Aktif',
    created_at: daysAgoISO(17),
    updated_at: hoursAgoISO(8),
  },
  {
    id: 'mat-09',
    qcode: 'QC-BB-1015',
    nama_material: 'Resin Epoxy Industri Hardener Set',
    deskripsi: 'Resin epoxy industri satu set dengan hardener untuk coating',
    satuan: 'kg',
    stok_saat_ini: 185,
    stok_minimum: 60,
    harga_satuan: 132000,
    foto_material: null,
    status: 'Aktif',
    created_at: daysAgoISO(15),
    updated_at: daysAgoISO(1),
  },
  {
    id: 'mat-10',
    qcode: 'QC-EL-5019',
    nama_material: 'MCB Schneider 3 Phase 32A C-Curve',
    deskripsi: 'MCB Schneider 3 phase 32A C-curve untuk panel listrik',
    satuan: 'pcs',
    stok_saat_ini: 18,
    stok_minimum: 15,
    harga_satuan: 245000,
    foto_material: null,
    status: 'Aktif',
    created_at: daysAgoISO(14),
    updated_at: daysAgoISO(4),
  },
  {
    id: 'mat-11',
    qcode: 'QC-KM-2019',
    nama_material: 'Lakban Bening Opp Tape 48mm x 90y',
    deskripsi: 'Lakban bening OPP 48mm x 90 yard untuk packing',
    satuan: 'box',
    stok_saat_ini: 32,
    stok_minimum: 12,
    harga_satuan: 390000,
    foto_material: null,
    status: 'Aktif',
    created_at: daysAgoISO(12),
    updated_at: daysAgoISO(2),
  },
  {
    id: 'mat-12',
    qcode: 'QC-AK-4010',
    nama_material: 'Helm Proyek Safety MSA V-Gard Putih',
    deskripsi: 'Helm proyek safety MSA V-Gard warna putih',
    satuan: 'pcs',
    stok_saat_ini: 28,
    stok_minimum: 10,
    harga_satuan: 115000,
    foto_material: null,
    status: 'Nonaktif',
    created_at: daysAgoISO(22),
    updated_at: daysAgoISO(10),
  },
];

const SEED_TRANSACTIONS: StockTransaction[] = [
  {
    id: 'tx-01',
    material_id: 'mat-01',
    qcode: 'QC-BB-1001',
    nama_material: 'Baut Baja Hex M12 x 50mm (SUS304)',
    satuan: 'pcs',
    transaction_type: 'in',
    quantity: 500,
    balance_before: 950,
    balance_after: 1450,
    reference_no: 'IN-261127-1042',
    party_name: 'PT Baja Nusantara Jaya',
    notes: 'Pengiriman batch PO-8821 lolos QC',
    transaction_date: hoursAgoISO(2),
    created_by: 'usr-staff-01',
    created_by_name: 'Bima Pratama',
    created_at: hoursAgoISO(2),
  },
  {
    id: 'tx-02',
    material_id: 'mat-03',
    qcode: 'QC-SP-3012',
    nama_material: 'Oli Hidrolik ISO VG 46 (Jerigen 20L)',
    satuan: 'liter',
    transaction_type: 'out',
    quantity: -40,
    balance_before: 80,
    balance_after: 40,
    reference_no: 'OUT-261127-4410',
    party_name: 'Divisi Maintenance Press Line 2',
    notes: 'Penggantian oli berkala mesin hidrolik',
    transaction_date: hoursAgoISO(4),
    created_by: 'usr-staff-01',
    created_by_name: 'Bima Pratama',
    created_at: hoursAgoISO(4),
  },
  {
    id: 'tx-03',
    material_id: 'mat-02',
    qcode: 'QC-KM-2004',
    nama_material: 'Kardus Packing Double Wall 60x40x40cm',
    satuan: 'pcs',
    transaction_type: 'out',
    quantity: -75,
    balance_before: 160,
    balance_after: 85,
    reference_no: 'OUT-261127-4402',
    party_name: 'Tim Ekspedisi Pengiriman Ekspor',
    notes: 'Kebutuhan packing order DO-9012',
    transaction_date: hoursAgoISO(5),
    created_by: 'usr-admin-01',
    created_by_name: 'Hesti Wulandari',
    created_at: hoursAgoISO(5),
  },
  {
    id: 'tx-04',
    material_id: 'mat-05',
    qcode: 'QC-KM-2011',
    nama_material: 'Stretch Film Wrapping 50cm x 300m',
    satuan: 'roll',
    transaction_type: 'out',
    quantity: -18,
    balance_before: 18,
    balance_after: 0,
    reference_no: 'OUT-261127-4398',
    party_name: 'Area Loading Dock Barat',
    notes: 'Pemakaian wrapping pallet pengiriman hari ini',
    transaction_date: hoursAgoISO(6),
    created_by: 'usr-staff-01',
    created_by_name: 'Bima Pratama',
    created_at: hoursAgoISO(6),
  },
  {
    id: 'tx-05',
    material_id: 'mat-08',
    qcode: 'QC-AK-4003',
    nama_material: 'Sarung Tangan Kerja Katun Nitril',
    satuan: 'pcs',
    transaction_type: 'adjustment',
    quantity: -6,
    balance_before: 30,
    balance_after: 24,
    reference_no: 'OPN-261126-7712',
    party_name: 'Audit Hesti Wulandari',
    reason: 'Rusak',
    notes: '6 pasang ditemukan lembab akibat kebocoran atap ringan',
    transaction_date: daysAgoISO(1, 15),
    created_by: 'usr-admin-01',
    created_by_name: 'Hesti Wulandari',
    created_at: daysAgoISO(1, 15),
  },
  {
    id: 'tx-06',
    material_id: 'mat-04',
    qcode: 'QC-BB-1008',
    nama_material: 'Plat Besi Mild Steel 2mm (120x240cm)',
    satuan: 'pcs',
    transaction_type: 'in',
    quantity: 30,
    balance_before: 34,
    balance_after: 64,
    reference_no: 'IN-261126-1019',
    party_name: 'CV Krakatau Steel Distribusi',
    notes: 'Surat Jalan SJ-2291/XI',
    transaction_date: daysAgoISO(1, 11),
    created_by: 'usr-staff-01',
    created_by_name: 'Bima Pratama',
    created_at: daysAgoISO(1, 11),
  },
  {
    id: 'tx-07',
    material_id: 'mat-09',
    qcode: 'QC-BB-1015',
    nama_material: 'Resin Epoxy Industri Hardener Set',
    satuan: 'kg',
    transaction_type: 'out',
    quantity: -35,
    balance_before: 220,
    balance_after: 185,
    reference_no: 'OUT-261126-4310',
    party_name: 'Line Coating & Finishing',
    notes: 'Batch produksi #409',
    transaction_date: daysAgoISO(2, 14),
    created_by: 'usr-staff-01',
    created_by_name: 'Bima Pratama',
    created_at: daysAgoISO(2, 14),
  },
  {
    id: 'tx-08',
    material_id: 'mat-06',
    qcode: 'QC-SP-3025',
    nama_material: 'Bearing SKF 6205-2RS Deep Groove',
    satuan: 'pcs',
    transaction_type: 'in',
    quantity: 60,
    balance_before: 52,
    balance_after: 112,
    reference_no: 'IN-261125-0991',
    party_name: 'PT Mitra Teknik Sentosa',
    notes: 'Restock buffer sparepart Q4',
    transaction_date: daysAgoISO(3, 10),
    created_by: 'usr-admin-01',
    created_by_name: 'Hesti Wulandari',
    created_at: daysAgoISO(3, 10),
  },
  {
    id: 'tx-09',
    material_id: 'mat-07',
    qcode: 'QC-EL-5002',
    nama_material: 'Kabel NYYHY 3x2.5mm Supreme (Roll 50m)',
    satuan: 'meter',
    transaction_type: 'out',
    quantity: -100,
    balance_before: 450,
    balance_after: 350,
    reference_no: 'OUT-261124-4201',
    party_name: 'Proyek Instalasi Panel Gudang Baru',
    notes: 'Permintaan tim elektrikal',
    transaction_date: daysAgoISO(4, 13),
    created_by: 'usr-staff-01',
    created_by_name: 'Bima Pratama',
    created_at: daysAgoISO(4, 13),
  },
  {
    id: 'tx-10',
    material_id: 'mat-11',
    qcode: 'QC-KM-2019',
    nama_material: 'Lakban Bening Opp Tape 48mm x 90y',
    satuan: 'box',
    transaction_type: 'in',
    quantity: 20,
    balance_before: 12,
    balance_after: 32,
    reference_no: 'IN-261123-0944',
    party_name: 'PT Indopack Mandiri',
    notes: 'Penerimaan rutin bulanan',
    transaction_date: daysAgoISO(5, 9),
    created_by: 'usr-staff-01',
    created_by_name: 'Bima Pratama',
    created_at: daysAgoISO(5, 9),
  },
  {
    id: 'tx-11',
    material_id: 'mat-01',
    qcode: 'QC-BB-1001',
    nama_material: 'Baut Baja Hex M12 x 50mm (SUS304)',
    satuan: 'pcs',
    transaction_type: 'out',
    quantity: -250,
    balance_before: 1200,
    balance_after: 950,
    reference_no: 'OUT-261122-4150',
    party_name: 'Line Perakitan Struktur A',
    notes: 'Order internal WO-771',
    transaction_date: daysAgoISO(6, 11),
    created_by: 'usr-staff-01',
    created_by_name: 'Bima Pratama',
    created_at: daysAgoISO(6, 11),
  },
  {
    id: 'tx-12',
    material_id: 'mat-10',
    qcode: 'QC-EL-5019',
    nama_material: 'MCB Schneider 3 Phase 32A C-Curve',
    satuan: 'pcs',
    transaction_type: 'in',
    quantity: 10,
    balance_before: 8,
    balance_after: 18,
    reference_no: 'IN-261121-0890',
    party_name: 'PT Sinar Elektrik Utama',
    notes: 'Pengadaan komponen panel cadangan',
    transaction_date: daysAgoISO(7, 16),
    created_by: 'usr-admin-01',
    created_by_name: 'Hesti Wulandari',
    created_at: daysAgoISO(7, 16),
  },
];

function readStore<T>(key: string, fallback: T): T {
  try {
    const raw = localStorage.getItem(key);
    if (!raw) {
      localStorage.setItem(key, JSON.stringify(fallback));
      return fallback;
    }
    return JSON.parse(raw) as T;
  } catch {
    return fallback;
  }
}

function writeStore<T>(key: string, value: T): void {
  try {
    localStorage.setItem(key, JSON.stringify(value));
  } catch {
    // Ignore storage quota errors in private browsing
  }
}

/** Profil lokal + akun demo yang belum ada di penyimpanan (mis. data lama). */
function loadProfiles(): Profile[] {
  const stored = readStore<Profile[]>(STORAGE_KEYS.PROFILES, DEMO_PROFILES);
  const missingDemo = DEMO_PROFILES.filter((d) => !stored.some((p) => p.id === d.id));
  return missingDemo.length > 0 ? [...stored, ...missingDemo] : stored;
}

function portalMismatchMessage(actual: UserRole, portal: UserRole): string {
  return `Akun ini terdaftar sebagai ${ROLE_LABEL[actual]}. Silakan masuk melalui portal ${ROLE_LABEL[actual]}, bukan portal ${ROLE_LABEL[portal]}.`;
}

export const warehouseService = {
  isLiveSupabase(): boolean {
    return isSupabaseConfigured;
  },

  async getSessionUser(): Promise<Profile | null> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { data } = await supabase.auth.getUser();
      if (!data.user) return null;
      const { data: profile } = await supabase
        .from('profiles')
        .select('*')
        .eq('id', data.user.id)
        .single();
      if (profile) return profile as Profile;
      return {
        id: data.user.id,
        email: data.user.email ?? '',
        full_name: (data.user.user_metadata?.full_name as string) ?? data.user.email ?? 'User',
        role: (data.user.user_metadata?.role as UserRole) ?? 'karyawan',
        department: 'Operasional Gudang',
        created_at: data.user.created_at,
      };
    }

    try {
      const saved = localStorage.getItem(STORAGE_KEYS.SESSION);
      return saved ? (JSON.parse(saved) as Profile) : DEMO_PROFILES[0];
    } catch {
      return DEMO_PROFILES[0];
    }
  },

  async signInWithDemoRole(role: UserRole): Promise<Profile> {
    const target = DEMO_PROFILES.find((p) => p.role === role) ?? DEMO_PROFILES[0];
    writeStore(STORAGE_KEYS.SESSION, target);
    return target;
  },

  async signIn(email: string, password: string, portal?: UserRole): Promise<Profile> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { error } = await supabase.auth.signInWithPassword({ email, password });
      if (error) throw new Error(error.message);
      const profile = await this.getSessionUser();
      if (!profile) throw new Error('Profil pengguna tidak ditemukan.');
      if (portal && profile.role !== portal) {
        await supabase.auth.signOut();
        throw new Error(portalMismatchMessage(profile.role, portal));
      }
      return profile;
    }

    const profiles = loadProfiles();
    const found = profiles.find((p) => p.email.toLowerCase() === email.trim().toLowerCase());
    if (!found) {
      throw new Error('Email tidak terdaftar. Gunakan akun demo atau daftar akun baru.');
    }
    if (password.length < 4) {
      throw new Error('Password minimal 4 karakter.');
    }
    if (portal && found.role !== portal) {
      throw new Error(portalMismatchMessage(found.role, portal));
    }
    writeStore(STORAGE_KEYS.SESSION, found);
    return found;
  },

  async register(params: {
    email: string;
    password: string;
    full_name: string;
    role?: UserRole; // diabaikan: pendaftaran mandiri selalu menjadi Karyawan
    department?: string;
  }): Promise<Profile> {
    // Akun Admin/Staff hanya diberikan oleh Admin lewat Kelola Pengguna.
    const role: UserRole = 'karyawan';
    const supabase = getSupabaseClient();
    if (supabase) {
      const { data, error } = await supabase.auth.signUp({
        email: params.email,
        password: params.password,
        options: {
          data: {
            full_name: params.full_name,
            role,
          },
        },
      });
      if (error) throw new Error(error.message);
      if (!data.user) throw new Error('Registrasi gagal.');
      return {
        id: data.user.id,
        email: params.email,
        full_name: params.full_name,
        role,
        department: params.department || 'Operasional Gudang',
        created_at: new Date().toISOString(),
      };
    }

    const profiles = loadProfiles();
    if (profiles.some((p) => p.email.toLowerCase() === params.email.trim().toLowerCase())) {
      throw new Error('Email sudah terdaftar.');
    }
    const newProfile: Profile = {
      id: `usr-${Date.now()}`,
      email: params.email.trim(),
      full_name: params.full_name.trim(),
      role,
      department: params.department?.trim() || 'Operasional Gudang',
      created_at: new Date().toISOString(),
    };
    writeStore(STORAGE_KEYS.PROFILES, [...profiles, newProfile]);
    writeStore(STORAGE_KEYS.SESSION, newProfile);
    return newProfile;
  },

  async signOut(): Promise<void> {
    const supabase = getSupabaseClient();
    if (supabase) {
      await supabase.auth.signOut();
      return;
    }
    localStorage.removeItem(STORAGE_KEYS.SESSION);
  },

  async requestPasswordReset(email: string): Promise<void> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { error } = await supabase.auth.resetPasswordForEmail(email.trim(), {
        redirectTo: window.location.origin,
      });
      if (error) throw new Error(error.message);
      return;
    }
    // Mode pratinjau: tidak ada email yang dikirim.
  },

  async updatePassword(newPassword: string): Promise<void> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { error } = await supabase.auth.updateUser({ password: newPassword });
      if (error) throw new Error(error.message);
      return;
    }
    // Mode pratinjau: password tidak disimpan.
  },

  async fetchProfiles(): Promise<Profile[]> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { data, error } = await supabase
        .from('profiles')
        .select('*')
        .order('created_at', { ascending: true });
      if (error) throw new Error(error.message);
      return (data ?? []) as Profile[];
    }
    return loadProfiles();
  },

  async updateProfileRole(profileId: string, role: UserRole, actor: Profile): Promise<void> {
    if (actor.role !== 'admin') {
      throw new Error('Hanya Admin Gudang yang dapat mengubah level pengguna.');
    }
    if (actor.id === profileId) {
      throw new Error('Anda tidak dapat mengubah level akun Anda sendiri.');
    }
    const supabase = getSupabaseClient();
    if (supabase) {
      const { error } = await supabase.from('profiles').update({ role }).eq('id', profileId);
      if (error) throw new Error(error.message);
      return;
    }
    const profiles = loadProfiles();
    if (!profiles.some((p) => p.id === profileId)) throw new Error('Pengguna tidak ditemukan.');
    writeStore(
      STORAGE_KEYS.PROFILES,
      profiles.map((p) => (p.id === profileId ? { ...p, role } : p))
    );
  },

  async fetchMaterials(): Promise<Material[]> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { data, error } = await supabase
        .from('materials')
        .select('*')
        .order('updated_at', { ascending: false });
      if (error) throw new Error(error.message);
      return (data ?? []) as Material[];
    }
    return readStore<Material[]>(STORAGE_KEYS.MATERIALS, SEED_MATERIALS);
  },

  async fetchTransactions(): Promise<StockTransaction[]> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { data, error } = await supabase
        .from('stock_transactions')
        .select('*, materials(qcode, nama_material, satuan)')
        .order('transaction_date', { ascending: false })
        .limit(500);
      if (error) throw new Error(error.message);
      return (data ?? []).map((row: Record<string, unknown>) => {
        const mat = row.materials as Record<string, unknown> | undefined;
        return {
          ...(row as unknown as StockTransaction),
          qcode: (mat?.qcode as string) ?? undefined,
          nama_material: (mat?.nama_material as string) ?? undefined,
          satuan: (mat?.satuan as Material['satuan']) ?? undefined,
        };
      });
    }
    return readStore<StockTransaction[]>(STORAGE_KEYS.TRANSACTIONS, SEED_TRANSACTIONS);
  },

  async saveMaterial(
    payload: Omit<Material, 'id' | 'created_at' | 'updated_at'>,
    editingId?: string
  ): Promise<Material> {
    const supabase = getSupabaseClient();
    if (supabase) {
      if (editingId) {
        const { data, error } = await supabase
          .from('materials')
          .update({ ...payload, updated_at: new Date().toISOString() })
          .eq('id', editingId)
          .select()
          .single();
        if (error) throw new Error(error.message);
        return data as Material;
      } else {
        const { data, error } = await supabase
          .from('materials')
          .insert(payload)
          .select()
          .single();
        if (error) throw new Error(error.message);
        return data as Material;
      }
    }

    const materials = readStore<Material[]>(STORAGE_KEYS.MATERIALS, SEED_MATERIALS);
    const normalizedQcode = payload.qcode.trim().toUpperCase();
    const duplicate = materials.find(
      (m) => m.qcode.toUpperCase() === normalizedQcode && m.id !== editingId
    );
    if (duplicate) {
      throw new Error(`Qcode ${normalizedQcode} sudah digunakan oleh "${duplicate.nama_material}".`);
    }

    const now = new Date().toISOString();
    if (editingId) {
      let updatedMat: Material | null = null;
      const next = materials.map((m) => {
        if (m.id === editingId) {
          updatedMat = {
            ...m,
            ...payload,
            qcode: normalizedQcode,
            updated_at: now,
          };
          return updatedMat;
        }
        return m;
      });
      if (!updatedMat) throw new Error('Material tidak ditemukan.');
      writeStore(STORAGE_KEYS.MATERIALS, next);
      return updatedMat;
    }

    const created: Material = {
      ...payload,
      id: `mat-${Date.now()}`,
      qcode: normalizedQcode,
      created_at: now,
      updated_at: now,
    };
    writeStore(STORAGE_KEYS.MATERIALS, [created, ...materials]);
    return created;
  },

  async deleteMaterial(materialId: string): Promise<void> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const { error } = await supabase.from('materials').delete().eq('id', materialId);
      if (error) {
        if (error.code === '23503') {
          throw new Error(
            'Material tidak dapat dihapus karena sudah memiliki riwayat mutasi stok. Ubah status menjadi Nonaktif.'
          );
        }
        throw new Error(error.message);
      }
      return;
    }

    const materials = readStore<Material[]>(STORAGE_KEYS.MATERIALS, SEED_MATERIALS);
    const transactions = readStore<StockTransaction[]>(STORAGE_KEYS.TRANSACTIONS, SEED_TRANSACTIONS);
    if (transactions.some((t) => t.material_id === materialId)) {
      throw new Error(
        'Material memiliki riwayat mutasi di Kartu Stok. Nonaktifkan status material daripada menghapus permanen.'
      );
    }
    writeStore(
      STORAGE_KEYS.MATERIALS,
      materials.filter((m) => m.id !== materialId)
    );
  },

  async submitBatchTransaction(
    payload: BatchTransactionPayload,
    actor: Profile
  ): Promise<StockTransaction[]> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const createdTxs: StockTransaction[] = [];
      for (const item of payload.items) {
        const { data, error } = await supabase.rpc('handle_stock_transaction', {
          p_material_id: item.material_id,
          p_type: payload.transaction_type,
          p_quantity: item.quantity,
          p_reference_no: payload.reference_no,
          p_party_name: payload.party_name,
          p_reason: null,
          p_notes: payload.notes ?? null,
          p_transaction_date: payload.transaction_date,
        });
        if (error) throw new Error(error.message);
        if (data) createdTxs.push(data as StockTransaction);
      }
      return createdTxs;
    }

    const materials = readStore<Material[]>(STORAGE_KEYS.MATERIALS, SEED_MATERIALS);
    const transactions = readStore<StockTransaction[]>(STORAGE_KEYS.TRANSACTIONS, SEED_TRANSACTIONS);

    // Validasi atomik seluruh baris sebelum commit (mencegah partial update jika ada stok kurang)
    const workingStockMap = new Map<string, number>();
    materials.forEach((m) => workingStockMap.set(m.id, m.stok_saat_ini));

    for (const item of payload.items) {
      const mat = materials.find((m) => m.id === item.material_id);
      if (!mat) throw new Error('Material yang dipilih tidak ditemukan.');
      if (mat.status !== 'Aktif') {
        throw new Error(`Material ${mat.qcode} berstatus Nonaktif.`);
      }
      if (item.quantity <= 0) {
        throw new Error(`Jumlah untuk ${mat.qcode} harus lebih dari 0.`);
      }
      const available = workingStockMap.get(mat.id) ?? 0;
      if (payload.transaction_type === 'out' && item.quantity > available) {
        throw new Error(
          `Stok tidak mencukupi untuk ${mat.qcode} (${mat.nama_material}). Diminta: ${item.quantity} ${mat.satuan}, Tersedia: ${available} ${mat.satuan}.`
        );
      }
      const nextQty =
        payload.transaction_type === 'in'
          ? available + item.quantity
          : available - item.quantity;
      workingStockMap.set(mat.id, nextQty);
    }

    const now = new Date().toISOString();
    const newTxs: StockTransaction[] = [];
    const runningBalance = new Map<string, number>();
    materials.forEach((m) => runningBalance.set(m.id, m.stok_saat_ini));

    payload.items.forEach((item, idx) => {
      const mat = materials.find((m) => m.id === item.material_id)!;
      const before = runningBalance.get(mat.id) ?? 0;
      const signed = payload.transaction_type === 'in' ? item.quantity : -item.quantity;
      const after = before + signed;
      runningBalance.set(mat.id, after);

      newTxs.push({
        id: `tx-${Date.now()}-${idx}`,
        material_id: mat.id,
        qcode: mat.qcode,
        nama_material: mat.nama_material,
        satuan: mat.satuan,
        transaction_type: payload.transaction_type,
        quantity: signed,
        balance_before: before,
        balance_after: after,
        reference_no: payload.reference_no.trim(),
        party_name: payload.party_name.trim(),
        notes: payload.notes?.trim() || null,
        transaction_date: payload.transaction_date || now,
        created_by: actor.id,
        created_by_name: actor.full_name,
        created_at: now,
      });
    });

    const updatedMaterials = materials.map((m) => ({
      ...m,
      stok_saat_ini: runningBalance.get(m.id) ?? m.stok_saat_ini,
      updated_at: workingStockMap.get(m.id) !== m.stok_saat_ini ? now : m.updated_at,
    }));

    writeStore(STORAGE_KEYS.MATERIALS, updatedMaterials);
    writeStore(STORAGE_KEYS.TRANSACTIONS, [...newTxs, ...transactions]);
    return newTxs;
  },

  async submitStockOpname(payload: OpnamePayload, actor: Profile): Promise<StockTransaction> {
    if (actor.role !== 'admin') {
      throw new Error('Hanya Admin Gudang yang berhak melakukan Stock Opname.');
    }

    const supabase = getSupabaseClient();
    if (supabase) {
      const { data, error } = await supabase.rpc('handle_stock_transaction', {
        p_material_id: payload.material_id,
        p_type: 'adjustment',
        p_quantity: payload.physical_stock,
        p_reference_no: payload.reference_no,
        p_party_name: `Opname (${actor.full_name})`,
        p_reason: payload.reason,
        p_notes: payload.notes ?? null,
        p_transaction_date: new Date().toISOString(),
      });
      if (error) throw new Error(error.message);
      return data as StockTransaction;
    }

    const materials = readStore<Material[]>(STORAGE_KEYS.MATERIALS, SEED_MATERIALS);
    const transactions = readStore<StockTransaction[]>(STORAGE_KEYS.TRANSACTIONS, SEED_TRANSACTIONS);
    const mat = materials.find((m) => m.id === payload.material_id);
    if (!mat) throw new Error('Material tidak ditemukan.');
    if (payload.physical_stock < 0) {
      throw new Error('Hasil hitung fisik tidak boleh bernilai negatif.');
    }

    const now = new Date().toISOString();
    const before = mat.stok_saat_ini;
    const after = payload.physical_stock;
    const diff = after - before;

    const tx: StockTransaction = {
      id: `tx-opn-${Date.now()}`,
      material_id: mat.id,
      qcode: mat.qcode,
      nama_material: mat.nama_material,
      satuan: mat.satuan,
      transaction_type: 'adjustment',
      quantity: diff,
      balance_before: before,
      balance_after: after,
      reference_no: payload.reference_no.trim(),
      party_name: `Audit ${actor.full_name}`,
      reason: payload.reason,
      notes: payload.notes?.trim() || null,
      transaction_date: now,
      created_by: actor.id,
      created_by_name: actor.full_name,
      created_at: now,
    };

    const updatedMaterials = materials.map((m) =>
      m.id === mat.id ? { ...m, stok_saat_ini: after, updated_at: now } : m
    );
    writeStore(STORAGE_KEYS.MATERIALS, updatedMaterials);
    writeStore(STORAGE_KEYS.TRANSACTIONS, [tx, ...transactions]);
    return tx;
  },

  async uploadMaterialPhoto(file: File): Promise<string> {
    const supabase = getSupabaseClient();
    if (supabase) {
      const ext = file.name.split('.').pop() || 'jpg';
      const path = `materials/${Date.now()}-${Math.random().toString(36).slice(2, 8)}.${ext}`;
      const { error } = await supabase.storage.from('material-photos').upload(path, file);
      if (error) throw new Error(error.message);
      const { data } = supabase.storage.from('material-photos').getPublicUrl(path);
      return data.publicUrl;
    }

    return new Promise((resolve, reject) => {
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () => reject(new Error('Gagal membaca file gambar.'));
      reader.readAsDataURL(file);
    });
  },

  resetLocalDemoData(): void {
    writeStore(STORAGE_KEYS.MATERIALS, SEED_MATERIALS);
    writeStore(STORAGE_KEYS.TRANSACTIONS, SEED_TRANSACTIONS);
    writeStore(STORAGE_KEYS.PROFILES, DEMO_PROFILES);
  },
};