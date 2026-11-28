export type UserRole = 'admin' | 'staff';

export type MaterialUnit =
  | 'pcs'
  | 'kg'
  | 'liter'
  | 'meter'
  | 'roll'
  | 'box'
  | 'set'
  | 'unit';

export type MaterialStatus = 'Aktif' | 'Nonaktif';

export type StockHealth = 'Aman' | 'Menipis' | 'Habis';

export type TransactionType = 'in' | 'out' | 'adjustment';

export type AdjustmentReason =
  | 'Selisih Hitung'
  | 'Rusak'
  | 'Hilang'
  | 'Koreksi Sistem';

export interface Profile {
  id: string;
  email: string;
  full_name: string;
  role: UserRole;
  department: string;
  avatar_url?: string | null;
  created_at: string;
}

export interface Category {
  id: string;
  code: string;
  name: string;
  description?: string;
}

export interface Material {
  id: string;
  kode_sku: string;
  nama_material: string;
  kategori: string;
  satuan: MaterialUnit;
  stok_saat_ini: number;
  stok_minimum: number;
  lokasi_rak: string;
  harga_satuan: number;
  foto_material?: string | null;
  status: MaterialStatus;
  created_at: string;
  updated_at: string;
}

export interface StockTransaction {
  id: string;
  material_id: string;
  kode_sku?: string;
  nama_material?: string;
  satuan?: MaterialUnit;
  transaction_type: TransactionType;
  quantity: number;
  balance_before: number;
  balance_after: number;
  reference_no: string;
  party_name: string;
  reason?: string | null;
  notes?: string | null;
  transaction_date: string;
  created_by: string;
  created_by_name: string;
  created_at: string;
}

export interface TransactionLineItem {
  material_id: string;
  quantity: number;
}

export interface BatchTransactionPayload {
  transaction_type: 'in' | 'out';
  reference_no: string;
  party_name: string;
  transaction_date: string;
  notes?: string;
  items: TransactionLineItem[];
}

export interface OpnamePayload {
  material_id: string;
  physical_stock: number;
  reason: AdjustmentReason;
  reference_no: string;
  notes?: string;
}

export type AppRoute = 'dashboard' | 'materials' | 'opname' | 'ledger';
