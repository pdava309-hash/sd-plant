import React, { useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Download,
  Plus,
  Search,
} from 'lucide-react';
import { Card, CardHeader } from '../ui/Card';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import type { Material, StockTransaction } from '../../types/database';
import {
  exportTransactionsToCSV,
  formatDateTimeID,
  formatNumber,
} from '../../lib/utils';

/** Nama pengambil yang disimpan di notes dengan format "Pengambil: Nama". */
function getTaker(notes?: string | null): string {
  const m = (notes ?? '').match(/^Pengambil:\s*(.+)$/);
  return m ? m[1].trim() : '';
}

/** Tanggal (YYYY-MM-DD) menurut zona waktu lokal, bukan UTC. */
function toLocalDay(iso: string): string {
  const d = new Date(iso);
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
}

interface TransactionHistoryViewProps {
  type: 'in' | 'out';
  materials: Material[];
  transactions: StockTransaction[];
  onRecord: () => void;
  onViewLedger: (materialId: string) => void;
}

const CONFIG = {
  in: {
    title: 'Riwayat Material Masuk',
    recordLabel: 'Catat Material Masuk',
    recordShort: 'Catat Masuk',
    partyLabel: 'Supplier / Sumber',
    searchPlaceholder: 'Cari nama material, Qcode, atau no. dokumen...',
    emptyTitle: 'Belum Ada Material Masuk',
    emptyDescription: 'Catat penerimaan material pertama untuk melihat riwayatnya di sini.',
    exportPrefix: 'riwayat-material-masuk',
    sign: '+',
    qtyClass: 'text-emerald-700',
    buttonVariant: 'emerald' as const,
    Icon: ArrowDownToLine,
  },
  out: {
    title: 'Riwayat Material Keluar',
    recordLabel: 'Catat Material Keluar',
    recordShort: 'Catat Keluar',
    partyLabel: 'Area Penggunaan',
    searchPlaceholder: 'Cari material, Qcode, no. dokumen, area, atau pengambil...',
    emptyTitle: 'Belum Ada Material Keluar',
    emptyDescription: 'Catat pengeluaran material pertama untuk melihat riwayatnya di sini.',
    exportPrefix: 'riwayat-material-keluar',
    sign: '-',
    qtyClass: 'text-amber-700',
    buttonVariant: 'amber' as const,
    Icon: ArrowUpFromLine,
  },
};

export function TransactionHistoryView({
  type,
  materials,
  transactions,
  onRecord,
  onViewLedger,
}: TransactionHistoryViewProps) {
  const cfg = CONFIG[type];
  const [search, setSearch] = useState('');
  const [dateFrom, setDateFrom] = useState('');
  const [dateTo, setDateTo] = useState('');

  const typeTransactions = useMemo(
    () => transactions.filter((tx) => tx.transaction_type === type),
    [transactions, type]
  );

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    return typeTransactions
      .filter((tx) => {
        if (q) {
          const hit =
            (tx.nama_material ?? '').toLowerCase().includes(q) ||
            (tx.qcode ?? '').toLowerCase().includes(q) ||
            tx.reference_no.toLowerCase().includes(q) ||
            tx.party_name.toLowerCase().includes(q) ||
            (tx.notes ?? '').toLowerCase().includes(q);
          if (!hit) return false;
        }
        const day = toLocalDay(tx.transaction_date);
        if (dateFrom && day < dateFrom) return false;
        if (dateTo && day > dateTo) return false;
        return true;
      })
      .sort(
        (a, b) =>
          new Date(b.transaction_date).getTime() - new Date(a.transaction_date).getTime()
      );
  }, [typeTransactions, search, dateFrom, dateTo]);

  const summary = useMemo(() => {
    const todayStr = toLocalDay(new Date().toISOString());
    return {
      documents: new Set(filtered.map((tx) => tx.reference_no)).size,
      materialTypes: new Set(filtered.map((tx) => tx.material_id)).size,
      today: filtered.filter((tx) => toLocalDay(tx.transaction_date) === todayStr).length,
    };
  }, [filtered]);

  const materialMap = useMemo(
    () => new Map(materials.map((m) => [m.id, m])),
    [materials]
  );

  const handleExport = () => {
    exportTransactionsToCSV(filtered, materials, cfg.exportPrefix);
  };

  const renderQty = (tx: StockTransaction, unit: string) => (
    <span className={`font-mono tabular-nums font-semibold ${cfg.qtyClass}`}>
      {cfg.sign}
      {formatNumber(Math.abs(tx.quantity))} {unit}
    </span>
  );

  return (
    <div className="space-y-4">
      {/* Ringkasan */}
      <div className="grid grid-cols-3 gap-3 sm:gap-4">
        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500">Dokumen Transaksi</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1.5">
            {formatNumber(summary.documents)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500">Jenis Material</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1.5">
            {formatNumber(summary.materialTypes)}
          </p>
        </Card>
        <Card className="p-4">
          <p className="text-xs font-medium text-slate-500">Hari Ini</p>
          <p className="text-2xl font-bold font-mono tabular-nums text-slate-900 mt-1.5">
            {formatNumber(summary.today)}
          </p>
        </Card>
      </div>

      {/* Toolbar */}
      <Card className="p-4">
        <div className="flex flex-wrap items-end gap-3">
          <div className="flex-1 min-w-[220px]">
            <label className="block text-[11px] font-medium text-slate-500 mb-1">
              Cari Transaksi
            </label>
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder={cfg.searchPlaceholder}
                className="w-full min-h-[44px] md:min-h-[38px] pl-9 pr-3 text-sm md:text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>

          <div className="w-[calc(50%-6px)] sm:w-[150px]">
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

          <div className="w-[calc(50%-6px)] sm:w-[150px]">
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

          <div className="flex items-center gap-2 w-full sm:w-auto">
            <Button
              variant="secondary"
              size="md"
              className="flex-1 sm:flex-none whitespace-nowrap"
              disabled={filtered.length === 0}
              onClick={handleExport}
              icon={<Download className="w-4 h-4" />}
            >
              Export CSV
            </Button>
            <Button
              variant={cfg.buttonVariant}
              size="md"
              className="flex-1 sm:flex-none whitespace-nowrap"
              onClick={onRecord}
              icon={<Plus className="w-4 h-4" />}
            >
              {cfg.recordShort}
            </Button>
          </div>
        </div>
      </Card>

      {/* Tabel desktop */}
      <Card className="hidden md:block overflow-hidden">
        <CardHeader
          title={cfg.title}
          subtitle={`${filtered.length} baris transaksi ditemukan`}
        />
        {filtered.length === 0 ? (
          <EmptyState
            title={typeTransactions.length === 0 ? cfg.emptyTitle : 'Transaksi Tidak Ditemukan'}
            description={
              typeTransactions.length === 0
                ? cfg.emptyDescription
                : 'Ubah kata kunci pencarian atau rentang tanggal.'
            }
            icon={<cfg.Icon className="w-6 h-6" />}
            action={
              typeTransactions.length === 0 ? (
                <Button size="sm" variant={cfg.buttonVariant} onClick={onRecord}>
                  {cfg.recordLabel}
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4">{type === 'in' ? 'Tanggal Masuk' : 'Tanggal Keluar'}</th>
                  <th className="py-3 px-4">No. Dokumen</th>
                  <th className="py-3 px-4">Nama Material & Qcode</th>
                  {type === 'in' ? (
                    <th className="py-3 px-4 text-right">Saldo Awal</th>
                  ) : (
                    <>
                      <th className="py-3 px-4">{cfg.partyLabel}</th>
                      <th className="py-3 px-4">Pengambil</th>
                    </>
                  )}
                  <th className="py-3 px-4 text-right">Jumlah</th>
                  <th className="py-3 px-4 text-right">Saldo Akhir</th>
                  <th className="py-3 px-4">Petugas</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {filtered.map((tx) => {
                  const mat = materialMap.get(tx.material_id);
                  const unit = tx.satuan ?? mat?.satuan ?? '';
                  return (
                    <tr
                      key={tx.id}
                      onClick={() => onViewLedger(tx.material_id)}
                      className="hover:bg-slate-50 transition-colors cursor-pointer"
                    >
                      <td className="py-2.5 px-4 whitespace-nowrap tabular-nums text-slate-800">
                        {formatDateTimeID(tx.transaction_date)}
                      </td>
                      <td className="py-2.5 px-4 whitespace-nowrap font-mono font-medium text-slate-900">
                        {tx.reference_no}
                      </td>
                      <td className="py-2.5 px-4">
                        <p className="font-medium text-slate-900 truncate max-w-[260px]">
                          {tx.nama_material ?? mat?.nama_material ?? '-'}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500">
                          {tx.qcode ?? mat?.qcode}
                        </p>
                      </td>
                      {type === 'in' ? (
                        <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-500 whitespace-nowrap">
                          {formatNumber(tx.balance_before)} {unit}
                        </td>
                      ) : (
                        <>
                          <td className="py-2.5 px-4">
                            <p className="text-slate-800 truncate max-w-[200px]">{tx.party_name}</p>
                            {tx.notes && !getTaker(tx.notes) && (
                              <p className="text-[11px] text-slate-500 truncate max-w-[200px]">
                                {tx.notes}
                              </p>
                            )}
                          </td>
                          <td className="py-2.5 px-4 text-slate-800 whitespace-nowrap">
                            {getTaker(tx.notes) || '-'}
                          </td>
                        </>
                      )}
                      <td className="py-2.5 px-4 text-right whitespace-nowrap">
                        {renderQty(tx, unit)}
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-900 whitespace-nowrap">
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

      {/* Kartu mobile */}
      <div className="md:hidden space-y-2.5">
        {filtered.length === 0 ? (
          <Card>
            <EmptyState
              title={typeTransactions.length === 0 ? cfg.emptyTitle : 'Transaksi Tidak Ditemukan'}
              description={
                typeTransactions.length === 0
                  ? cfg.emptyDescription
                  : 'Ubah kata kunci pencarian atau rentang tanggal.'
              }
            />
          </Card>
        ) : (
          filtered.map((tx) => {
            const mat = materialMap.get(tx.material_id);
            const unit = tx.satuan ?? mat?.satuan ?? '';
            return (
              <Card
                key={tx.id}
                className="p-3.5 cursor-pointer"
              >
                <div
                  onClick={() => onViewLedger(tx.material_id)}
                  role="button"
                  tabIndex={0}
                  onKeyDown={(e) => {
                    if (e.key === 'Enter') onViewLedger(tx.material_id);
                  }}
                >
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-slate-500">{tx.reference_no}</span>
                    <span className="text-[11px] text-slate-500 tabular-nums">
                      {formatDateTimeID(tx.transaction_date)}
                    </span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900 mt-1">
                    {tx.nama_material ?? mat?.nama_material}
                  </p>
                  <p className="text-[11px] font-mono text-slate-500">{tx.qcode ?? mat?.qcode}</p>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {type === 'in'
                      ? tx.created_by_name
                      : `${tx.party_name}${getTaker(tx.notes) ? ` · ${getTaker(tx.notes)}` : ''}`}
                  </p>
                  <div className="mt-2.5 pt-2.5 border-t border-slate-100 flex items-center justify-between text-xs">
                    <span className="font-mono tabular-nums text-slate-500">
                      Saldo akhir:{' '}
                      <strong className="text-slate-900">{formatNumber(tx.balance_after)}</strong>{' '}
                      {unit}
                    </span>
                    {renderQty(tx, unit)}
                  </div>
                </div>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}