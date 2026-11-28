export type UserRole = 'admin' | 'staff' | 'karyawan';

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

export interface Material {
  id: string;
  qcode: string;
  nama_material: string;
  deskripsi: string;
  satuan: MaterialUnit;
  stok_saat_ini: number;
  stok_minimum: number;
  harga_satuan: number;
  foto_material?: string | null;
  status: MaterialStatus;
  created_at: string;
  updated_at: string;
}

export interface StockTransaction {
  id: string;
  material_id: string;
  qcode?: string;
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

export type AppRoute =
  | 'dashboard'
  | 'materials'
  | 'inbound'
  | 'outbound'
  | 'out-of-stock'
  | 'opname'
  | 'ledger';