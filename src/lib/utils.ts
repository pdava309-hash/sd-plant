import type { Material, StockHealth, StockTransaction } from '../types/database';

export function getStockHealth(material: Pick<Material, 'stok_saat_ini' | 'stok_minimum'>): StockHealth {
  if (material.stok_saat_ini <= 0) {
    return 'Habis';
  }
  if (material.stok_saat_ini <= material.stok_minimum) {
    return 'Menipis';
  }
  return 'Aman';
}

export function formatNumber(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    maximumFractionDigits: 2,
  }).format(value);
}

export function formatCurrencyIDR(value: number): string {
  return new Intl.NumberFormat('id-ID', {
    style: 'currency',
    currency: 'IDR',
    maximumFractionDigits: 0,
  }).format(value);
}

export function formatDateTimeID(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
    hour: '2-digit',
    minute: '2-digit',
  }).format(date);
}

export function formatDateShortID(isoDate: string): string {
  const date = new Date(isoDate);
  if (Number.isNaN(date.getTime())) return isoDate;
  return new Intl.DateTimeFormat('id-ID', {
    day: '2-digit',
    month: 'short',
    year: 'numeric',
  }).format(date);
}

export function generateReferenceNo(prefix: 'IN' | 'OUT' | 'OPN'): string {
  const now = new Date();
  const y = now.getFullYear().toString().slice(-2);
  const m = String(now.getMonth() + 1).padStart(2, '0');
  const d = String(now.getDate()).padStart(2, '0');
  const rand = Math.floor(1000 + Math.random() * 9000);
  return `${prefix}-${y}${m}${d}-${rand}`;
}

export function exportTransactionsToCSV(
  transactions: StockTransaction[],
  materials: Material[],
  filenamePrefix = 'laporan-mutasi-gudang'
): void {
  const materialMap = new Map(materials.map((m) => [m.id, m]));
  const headers = [
    'Tanggal Transaksi',
    'No. Referensi',
    'Jenis',
    'Kode SKU',
    'Nama Material',
    'Satuan',
    'Saldo Awal',
    'Perubahan',
    'Saldo Akhir',
    'Supplier / Tujuan / Audit',
    'Alasan Opname',
    'Catatan',
    'Petugas',
  ];

  const typeLabel: Record<StockTransaction['transaction_type'], string> = {
    in: 'Barang Masuk',
    out: 'Barang Keluar',
    adjustment: 'Stock Opname',
  };

  const escapeCsv = (val: string | number | null | undefined): string => {
    const str = String(val ?? '');
    if (/[",\n;]/.test(str)) {
      return `"${str.replace(/"/g, '""')}"`;
    }
    return str;
  };

  const rows = transactions.map((tx) => {
    const mat = materialMap.get(tx.material_id);
    return [
      formatDateTimeID(tx.transaction_date),
      tx.reference_no,
      typeLabel[tx.transaction_type],
      tx.kode_sku ?? mat?.kode_sku ?? '-',
      tx.nama_material ?? mat?.nama_material ?? '-',
      tx.satuan ?? mat?.satuan ?? '-',
      tx.balance_before,
      tx.quantity > 0 ? `+${tx.quantity}` : tx.quantity,
      tx.balance_after,
      tx.party_name,
      tx.reason ?? '-',
      tx.notes ?? '-',
      tx.created_by_name,
    ]
      .map(escapeCsv)
      .join(',');
  });

  const csvContent = '\uFEFF' + [headers.join(','), ...rows].join('\n');
  const blob = new Blob([csvContent], { type: 'text/csv;charset=utf-8;' });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  const dateStamp = new Date().toISOString().slice(0, 10);
  link.href = url;
  link.setAttribute('download', `${filenamePrefix}-${dateStamp}.csv`);
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
