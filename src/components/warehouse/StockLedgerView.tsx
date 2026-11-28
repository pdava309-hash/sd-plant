import React, { useEffect, useMemo, useState } from 'react';
import { Download, History, ArrowDownToLine, ArrowUpFromLine, SlidersHorizontal } from 'lucide-react';
import { Card, CardHeader } from '../ui/Card';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import type { Material, StockTransaction, TransactionType } from '../../types/database';
import {
  exportTransactionsToCSV,
  formatDateTimeID,
  formatNumber,
} from '../../lib/utils';

/** Tanggal (YYYY-MM-DD) menurut zona waktu lokal, bukan UTC. */
function toLocalDay(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

interface StockLedgerViewProps {
  materials: Material[];
  transactions: StockTransaction[];
  initialMaterialId?: string | null;
}

export function StockLedgerView({
  materials,
  transactions,
  initialMaterialId,
}: StockLedgerViewProps) {
  const [selectedMaterialId, setSelectedMaterialId] = useState<string>(
    initialMaterialId || 'ALL'
  );
  const [typeFilter, setTypeFilter] = useState<'ALL' | TransactionType>('ALL');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  useEffect(() => {
    if (initialMaterialId) {
      setSelectedMaterialId(initialMaterialId);
    }
  }, [initialMaterialId]);

  const materialMap = useMemo(
    () => new Map(materials.map((m) => [m.id, m])),
    [materials]
  );

  const selectedMaterial =
    selectedMaterialId !== 'ALL' ? materialMap.get(selectedMaterialId) : undefined;

  const filtered = useMemo(() => {
    return transactions
      .filter((tx) => {
        if (selectedMaterialId !== 'ALL' && tx.material_id !== selectedMaterialId) {
          return false;
        }
        if (typeFilter !== 'ALL' && tx.transaction_type !== typeFilter) {
          return false;
        }
        const txDay = toLocalDay(tx.transaction_date);
        if (dateFrom && txDay < dateFrom) return false;
        if (dateTo && txDay > dateTo) return false;
        return true;
      })
      .sort(
        (a, b) =>
          new Date(b.transaction_date).getTime() - new Date(a.transaction_date).getTime()
      );
  }, [transactions, selectedMaterialId, typeFilter, dateFrom, dateTo]);

  const summary = useMemo(() => {
    let totalIn = 0;
    let totalOut = 0;
    filtered.forEach((tx) => {
      if (tx.quantity > 0) totalIn += tx.quantity;
      if (tx.quantity < 0) totalOut += Math.abs(tx.quantity);
    });
    return { totalIn, totalOut };
  }, [filtered]);

  const handleExport = () => {
    const prefix = selectedMaterial
      ? `kartu-stok-${selectedMaterial.qcode.toLowerCase()}`
      : 'laporan-mutasi-gudang';
    exportTransactionsToCSV(filtered, materials, prefix);
  };

  const renderTypeLabel = (type: TransactionType) => {
    if (type === 'in') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-emerald-700">
          <ArrowDownToLine className="w-3.5 h-3.5" />
          Masuk
        </span>
      );
    }
    if (type === 'out') {
      return (
        <span className="inline-flex items-center gap-1 text-xs font-semibold text-amber-700">
          <ArrowUpFromLine className="w-3.5 h-3.5" />
          Keluar
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1 text-xs font-semibold text-blue-700">
        <SlidersHorizontal className="w-3.5 h-3.5" />
        Opname
      </span>
    );
  };

  return (
    <div className="space-y-4">
      {/* Filter Bar */}
      <Card className="p-4">
        <div className="grid grid-cols-1 md:grid-cols-12 gap-3 items-end">
          <div className="md:col-span-4">
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Kartu Stok Material
            </label>
            <select
              value={selectedMaterialId}
              onChange={(e) => setSelectedMaterialId(e.target.value)}
              className="w-full min-h-[44px] md:min-h-[38px] px-3 text-xs bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:border-blue-600"
            >
              <option value="ALL">Semua Material (Riwayat Global)</option>
              {materials.map((m) => (
                <option key={m.id} value={m.id}>
                  {m.nama_material} ({m.qcode})
                </option>
              ))}
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Jenis Mutasi
            </label>
            <select
              value={typeFilter}
              onChange={(e) => setTypeFilter(e.target.value as 'ALL' | TransactionType)}
              className="w-full min-h-[44px] md:min-h-[38px] px-3 text-xs bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:border-blue-600"
            >
              <option value="ALL">Semua Jenis</option>
              <option value="in">Barang Masuk</option>
              <option value="out">Barang Keluar</option>
              <option value="adjustment">Stock Opname</option>
            </select>
          </div>

          <div className="md:col-span-2">
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Dari Tanggal
            </label>
            <input
              type="date"
              value={dateFrom}
              onChange={(e) => setDateFrom(e.target.value)}
              className="w-full min-h-[44px] md:min-h-[38px] px-3 text-xs bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="md:col-span-2">
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Sampai Tanggal
            </label>
            <input
              type="date"
              value={dateTo}
              onChange={(e) => setDateTo(e.target.value)}
              className="w-full min-h-[44px] md:min-h-[38px] px-3 text-xs bg-white border border-slate-300 rounded-lg text-slate-800 focus:outline-none focus:border-blue-600"
            />
          </div>

          <div className="md:col-span-2 flex justify-end">
            <Button
              variant="primary"
              size="md"
              className="w-full"
              disabled={filtered.length === 0}
              onClick={handleExport}
              icon={<Download className="w-4 h-4" />}
            >
              Export CSV
            </Button>
          </div>
        </div>
      </Card>

      {/* Selected Material Summary Header (Stock Card Header) */}
      {selectedMaterial && (
        <Card className="p-4 sm:p-5">
          <div className="flex flex-col md:flex-row md:items-center justify-between gap-4">
            <div>
              <p className="text-xs font-mono text-slate-500">
                {selectedMaterial.qcode}
                {selectedMaterial.deskripsi ? ` · ${selectedMaterial.deskripsi}` : ''}
              </p>
              <h2 className="text-base font-bold text-slate-900 mt-0.5">
                Kartu Stok: {selectedMaterial.nama_material}
              </h2>
            </div>

            <div className="grid grid-cols-3 gap-4 sm:gap-6 border-t md:border-t-0 pt-3 md:pt-0 border-slate-100">
              <div>
                <p className="text-[11px] text-slate-500">Total Masuk</p>
                <p className="text-sm sm:text-base font-mono tabular-nums font-bold text-emerald-700">
                  +{formatNumber(summary.totalIn)} {selectedMaterial.satuan}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Total Keluar</p>
                <p className="text-sm sm:text-base font-mono tabular-nums font-bold text-amber-700">
                  -{formatNumber(summary.totalOut)} {selectedMaterial.satuan}
                </p>
              </div>
              <div>
                <p className="text-[11px] text-slate-500">Saldo Akhir Saat Ini</p>
                <p className="text-sm sm:text-base font-mono tabular-nums font-bold text-slate-900">
                  {formatNumber(selectedMaterial.stok_saat_ini)} {selectedMaterial.satuan}
                </p>
              </div>
            </div>
          </div>
        </Card>
      )}

      {/* Desktop Ledger Table */}
      <Card className="hidden md:block overflow-hidden">
        <CardHeader
          title="Riwayat Mutasi Kronologis"
          subtitle={`${filtered.length} baris transaksi ditemukan`}
        />
        {filtered.length === 0 ? (
          <EmptyState
            title="Tidak Ada Data Mutasi"
            description="Ubah rentang tanggal atau filter material untuk melihat kartu stok."
            icon={<History className="w-6 h-6" />}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4">Waktu & Referensi</th>
                  <th className="py-3 px-4">Material</th>
                  <th className="py-3 px-4">Jenis</th>
                  <th className="py-3 px-4">Supplier / Tujuan</th>
                  <th className="py-3 px-4 text-right">Saldo Awal</th>
                  <th className="py-3 px-4 text-right">Mutasi</th>
                  <th className="py-3 px-4 text-right">Saldo Akhir</th>
                  <th className="py-3 px-4">Petugas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {filtered.map((tx) => {
                  const mat = materialMap.get(tx.material_id);
                  const unit = tx.satuan ?? mat?.satuan ?? '';
                  return (
                    <tr key={tx.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        <p className="font-mono font-medium text-slate-900">{tx.reference_no}</p>
                        <p className="text-[11px] text-slate-500 tabular-nums">
                          {formatDateTimeID(tx.transaction_date)}
                        </p>
                      </td>
                      <td className="py-2.5 px-4">
                        <p className="font-medium text-slate-900 truncate max-w-[220px]">
                          {tx.nama_material ?? mat?.nama_material ?? '-'}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500">
                          {tx.qcode ?? mat?.qcode}
                        </p>
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap">
                        {renderTypeLabel(tx.transaction_type)}
                      </td>
                      <td className="py-2.5 px-4">
                        <p className="text-slate-800 truncate max-w-[180px]">{tx.party_name}</p>
                        {(tx.reason || tx.notes) && (
                          <p className="text-[11px] text-slate-500 truncate max-w-[180px]">
                            {tx.reason ? `${tx.reason} · ` : ''}
                            {tx.notes}
                          </p>
                        )}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-500">
                        {formatNumber(tx.balance_before)} {unit}
                      </td>
                      <td
                        className={`py-2.5 px-4 text-right font-mono tabular-nums font-semibold ${
                          tx.quantity > 0
                            ? 'text-emerald-700'
                            : tx.quantity < 0
                            ? 'text-red-600'
                            : 'text-slate-600'
                        }`}
                      >
                        {tx.quantity > 0 ? `+${formatNumber(tx.quantity)}` : formatNumber(tx.quantity)}{' '}
                        {unit}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                        {formatNumber(tx.balance_after)} {unit}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 whitespace-nowrap">
                        {tx.created_by_name}
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Mobile Ledger Card List */}
      <div className="md:hidden space-y-2.5">
        {filtered.length === 0 ? (
          <Card>
            <EmptyState
              title="Tidak Ada Data Mutasi"
              description="Coba ubah filter tanggal atau material."
            />
          </Card>
        ) : (
          filtered.map((tx) => {
            const mat = materialMap.get(tx.material_id);
            const unit = tx.satuan ?? mat?.satuan ?? '';
            return (
              <Card key={tx.id} className="p-3.5">
                <div className="flex items-center justify-between gap-2">
                  {renderTypeLabel(tx.transaction_type)}
                  <span className="text-[11px] text-slate-500 tabular-nums">
                    {formatDateTimeID(tx.transaction_date)}
                  </span>
                </div>
                <p className="text-sm font-semibold text-slate-900 mt-1">
                  {tx.nama_material ?? mat?.nama_material}
                </p>
                <p className="text-xs text-slate-500 mt-0.5">
                  {tx.party_name} · {tx.created_by_name}
                </p>
                <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs font-mono tabular-nums">
                  <span className="text-slate-500">
                    {formatNumber(tx.balance_before)} →{' '}
                    <strong className="text-slate-900">{formatNumber(tx.balance_after)}</strong>{' '}
                    {unit}
                  </span>
                  <span
                    className={`font-bold ${
                      tx.quantity > 0 ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {tx.quantity > 0 ? `+${formatNumber(tx.quantity)}` : formatNumber(tx.quantity)}{' '}
                    {unit}
                  </span>
                </div>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}