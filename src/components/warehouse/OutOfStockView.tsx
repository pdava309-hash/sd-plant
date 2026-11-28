import React, { useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  CheckCircle2,
  History,
  Package,
  Search,
  XCircle,
} from 'lucide-react';
import { Card, CardHeader } from '../ui/Card';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import type { Material, StockTransaction } from '../../types/database';
import { formatDateTimeID, formatNumber } from '../../lib/utils';

interface OutOfStockViewProps {
  materials: Material[];
  transactions: StockTransaction[];
  onRestock: (materialId: string) => void;
  onViewLedger: (materialId: string) => void;
}

export function OutOfStockView({
  materials,
  transactions,
  onRestock,
  onViewLedger,
}: OutOfStockViewProps) {
  const [search, setSearch] = useState('');

  const outOfStock = useMemo(
    () => materials.filter((m) => m.status === 'Aktif' && m.stok_saat_ini <= 0),
    [materials]
  );

  // Waktu pergerakan stok terakhir per material (biasanya saat stok menjadi 0)
  const lastMovement = useMemo(() => {
    const map = new Map<string, string>();
    transactions.forEach((tx) => {
      const current = map.get(tx.material_id);
      if (!current || new Date(tx.transaction_date) > new Date(current)) {
        map.set(tx.material_id, tx.transaction_date);
      }
    });
    return map;
  }, [transactions]);

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = q
      ? outOfStock.filter(
          (m) =>
            m.nama_material.toLowerCase().includes(q) ||
            m.qcode.toLowerCase().includes(q) ||
            m.deskripsi.toLowerCase().includes(q)
        )
      : outOfStock;
    return [...list].sort((a, b) => {
      const ta = lastMovement.get(a.id);
      const tb = lastMovement.get(b.id);
      if (ta && tb) return new Date(tb).getTime() - new Date(ta).getTime();
      if (ta) return -1;
      if (tb) return 1;
      return a.nama_material.localeCompare(b.nama_material);
    });
  }, [outOfStock, search, lastMovement]);

  return (
    <div className="space-y-4">
      {/* Ringkasan */}
      <Card
        className={`p-4 sm:p-5 ${
          outOfStock.length > 0 ? 'bg-red-50 border-red-200' : 'bg-emerald-50 border-emerald-200'
        }`}
      >
        <div className="flex items-start gap-3">
          {outOfStock.length > 0 ? (
            <XCircle className="w-5 h-5 text-red-600 shrink-0 mt-0.5" />
          ) : (
            <CheckCircle2 className="w-5 h-5 text-emerald-600 shrink-0 mt-0.5" />
          )}
          <div>
            <h2
              className={`text-sm font-semibold ${
                outOfStock.length > 0 ? 'text-red-900' : 'text-emerald-900'
              }`}
            >
              {outOfStock.length > 0
                ? `${formatNumber(outOfStock.length)} material sedang habis`
                : 'Tidak ada material yang habis'}
            </h2>
            <p
              className={`text-xs mt-0.5 leading-relaxed ${
                outOfStock.length > 0 ? 'text-red-800' : 'text-emerald-800'
              }`}
            >
              {outOfStock.length > 0
                ? 'Stok material berikut sudah 0. Catat material masuk begitu barang tiba.'
                : 'Semua material aktif masih memiliki stok.'}
            </p>
          </div>
        </div>
      </Card>

      {/* Pencarian */}
      <Card className="p-4">
        <div className="relative">
          <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
          <input
            type="search"
            value={search}
            onChange={(e) => setSearch(e.target.value)}
            placeholder="Cari nama material, Qcode, atau deskripsi..."
            className="w-full min-h-[44px] md:min-h-[38px] pl-9 pr-3 text-sm md:text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-blue-600"
          />
        </div>
      </Card>

      {/* Tabel desktop */}
      <Card className="hidden md:block overflow-hidden">
        <CardHeader
          title="Daftar Material Habis"
          subtitle={`${filtered.length} material ditemukan`}
        />
        {filtered.length === 0 ? (
          <EmptyState
            title={outOfStock.length === 0 ? 'Tidak Ada Material Habis' : 'Material Tidak Ditemukan'}
            description={
              outOfStock.length === 0
                ? 'Semua material aktif masih memiliki stok.'
                : 'Ubah kata kunci pencarian.'
            }
            icon={<CheckCircle2 className="w-6 h-6 text-emerald-600" />}
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4">Nama Material & Qcode</th>
                  <th className="py-3 px-4">Deskripsi Material</th>
                  <th className="py-3 px-4 text-right">Stok Min</th>
                  <th className="py-3 px-4">Terakhir Bergerak</th>
                  <th className="py-3 px-4 text-right">Aksi</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {filtered.map((mat) => {
                  const last = lastMovement.get(mat.id);
                  return (
                    <tr key={mat.id} className="hover:bg-slate-50 transition-colors">
                      <td className="py-2.5 px-4">
                        <div className="flex items-center gap-3">
                          {mat.foto_material ? (
                            <img
                              src={mat.foto_material}
                              alt={mat.nama_material}
                              referrerPolicy="no-referrer"
                              className="w-10 h-10 rounded-lg object-cover border border-slate-200 shrink-0"
                            />
                          ) : (
                            <div className="w-10 h-10 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                              <Package className="w-4 h-4" />
                            </div>
                          )}
                          <div className="min-w-0">
                            <p className="font-semibold text-slate-900 truncate max-w-[260px]">
                              {mat.nama_material}
                            </p>
                            <p className="text-[11px] text-slate-500 font-mono">{mat.qcode}</p>
                          </div>
                        </div>
                      </td>
                      <td className="py-2.5 px-4">
                        <p className="text-slate-700 line-clamp-2 max-w-[320px]">
                          {mat.deskripsi || '-'}
                        </p>
                      </td>
                      <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-500">
                        {formatNumber(mat.stok_minimum)} {mat.satuan}
                      </td>
                      <td className="py-2.5 px-4 text-slate-600 whitespace-nowrap tabular-nums">
                        {last ? formatDateTimeID(last) : '-'}
                      </td>
                      <td className="py-2.5 px-4">
                        <div className="flex items-center justify-end gap-1.5">
                          <Button
                            size="sm"
                            variant="emerald"
                            onClick={() => onRestock(mat.id)}
                            icon={<ArrowDownToLine className="w-3.5 h-3.5" />}
                          >
                            Restok
                          </Button>
                          <button
                            type="button"
                            onClick={() => onViewLedger(mat.id)}
                            title="Lihat Kartu Stok"
                            className="p-1.5 rounded-md text-slate-600 hover:bg-slate-100 cursor-pointer"
                          >
                            <History className="w-4 h-4" />
                          </button>
                        </div>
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
      <div className="md:hidden space-y-3">
        {filtered.length === 0 ? (
          <Card>
            <EmptyState
              title={outOfStock.length === 0 ? 'Tidak Ada Material Habis' : 'Material Tidak Ditemukan'}
              description={
                outOfStock.length === 0
                  ? 'Semua material aktif masih memiliki stok.'
                  : 'Ubah kata kunci pencarian.'
              }
            />
          </Card>
        ) : (
          filtered.map((mat) => {
            const last = lastMovement.get(mat.id);
            return (
              <Card key={mat.id} className="p-4">
                <div className="flex items-start gap-3">
                  {mat.foto_material ? (
                    <img
                      src={mat.foto_material}
                      alt={mat.nama_material}
                      referrerPolicy="no-referrer"
                      className="w-12 h-12 rounded-lg object-cover border border-slate-200 shrink-0"
                    />
                  ) : (
                    <div className="w-12 h-12 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                      <Package className="w-5 h-5" />
                    </div>
                  )}
                  <div className="min-w-0 flex-1">
                    <h3 className="text-sm font-semibold text-slate-900 leading-snug">
                      {mat.nama_material}
                    </h3>
                    <p className="text-[11px] font-mono text-slate-500 mt-0.5">{mat.qcode}</p>
                    <p className="text-xs text-slate-500 mt-0.5 line-clamp-2">
                      {mat.deskripsi || '-'}
                    </p>
                  </div>
                </div>

                <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                  <span className="text-slate-500">
                    Terakhir bergerak:{' '}
                    <span className="text-slate-700 tabular-nums">
                      {last ? formatDateTimeID(last) : '-'}
                    </span>
                  </span>
                  <span className="font-mono tabular-nums text-slate-500">
                    Min {formatNumber(mat.stok_minimum)}
                  </span>
                </div>

                <div className="mt-3 grid grid-cols-2 gap-2">
                  <button
                    type="button"
                    onClick={() => onRestock(mat.id)}
                    className="min-h-[44px] rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <ArrowDownToLine className="w-3.5 h-3.5" />
                    Restok
                  </button>
                  <button
                    type="button"
                    onClick={() => onViewLedger(mat.id)}
                    className="min-h-[44px] rounded-lg bg-slate-100 border border-slate-200 text-slate-800 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                  >
                    <History className="w-3.5 h-3.5" />
                    Kartu Stok
                  </button>
                </div>
              </Card>
            );
          })
        )}
      </div>
    </div>
  );
}
