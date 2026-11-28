import type { UserRole } from '../types/database';

/** Urutan level dari tertinggi ke terendah. */
export const ROLE_ORDER: UserRole[] = ['admin', 'staff', 'karyawan'];

export const ROLE_LEVEL: Record<UserRole, number> = {
  admin: 3,
  staff: 2,
  karyawan: 1,
};

export const ROLE_LABEL: Record<UserRole, string> = {
  admin: 'Admin Gudang',
  staff: 'Staff Lapangan',
  karyawan: 'Karyawan',
};

export const ROLE_SHORT_LABEL: Record<UserRole, string> = {
  admin: 'Admin',
  staff: 'Staff',
  karyawan: 'Karyawan',
};

export const ROLE_DESCRIPTION: Record<UserRole, string> = {
  admin: 'Akses penuh: kelola material, stock opname, dan pengguna.',
  staff: 'Catat material masuk & keluar, serta lihat kartu stok.',
  karyawan: 'Lihat stok material, riwayat, dan kartu stok.',
};

export type Permission =
  | 'viewData'
  | 'recordTransaction'
  | 'manageMaterials'
  | 'stockOpname'
  | 'manageUsers';

/** Level minimum yang dibutuhkan untuk setiap izin. */
const MIN_ROLE: Record<Permission, UserRole> = {
  viewData: 'karyawan',
  recordTransaction: 'staff',
  manageMaterials: 'admin',
  stockOpname: 'admin',
  manageUsers: 'admin',
};

export function hasPermission(role: UserRole | null | undefined, permission: Permission): boolean {
  if (!role) return false;
  return ROLE_LEVEL[role] >= ROLE_LEVEL[MIN_ROLE[permission]];
}
