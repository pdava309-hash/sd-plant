import React, { useMemo, useState } from 'react';
import {
  Search,
  Plus,
  Edit3,
  Trash2,
  ArrowDownToLine,
  ArrowUpFromLine,
  History,
  CheckCircle2,
  AlertTriangle,
  XCircle,
  Package,
  ChevronLeft,
  ChevronRight,
} from 'lucide-react';
import { Card } from '../ui/Card';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import type { Category, Material, StockHealth, UserRole } from '../../types/database';
import { formatCurrencyIDR, formatNumber, getStockHealth } from '../../lib/utils';

interface MaterialsViewProps {
  materials: Material[];
  categories: Category[];
  userRole: UserRole;
  onAddMaterial: () => void;
  onEditMaterial: (material: Material) => void;
  onDeleteMaterial: (material: Material) => void;
  onQuickTransaction: (type: 'in' | 'out', materialId: string) => void;
  onViewLedger: (materialId: string) => void;
}

type SortKey = 'updated' | 'name' | 'stock_asc' | 'value_desc';

export function MaterialsView({
  materials,
  categories,
  userRole,
  onAddMaterial,
  onEditMaterial,
  onDeleteMaterial,
  onQuickTransaction,
  onViewLedger,
}: MaterialsViewProps) {
  const [search, setSearch] = useState('');
  const [categoryFilter, setCategoryFilter] = useState<string>('Semua');
  const [healthFilter, setHealthFilter] = useState<'Semua' | StockHealth>('Semua');
  const [sortBy, setSortBy] = useState<SortKey>('updated');
  const [page, setPage] = useState(1);
  const pageSize = 8;

  const isAdmin = userRole === 'admin';

  const filtered = useMemo(() => {
    const q = search.trim().toLowerCase();
    const list = materials.filter((m) => {
      if (q) {
        const hit =
          m.kode_sku.toLowerCase().includes(q) ||
          m.nama_material.toLowerCase().includes(q) ||
          m.lokasi_rak.toLowerCase().includes(q);
        if (!hit) return false;
      }
      if (categoryFilter !== 'Semua' && m.kategori !== categoryFilter) {
        return false;
      }
      if (healthFilter !== 'Semua' && getStockHealth(m) !== healthFilter) {
        return false;
      }
      return true;
    });

    list.sort((a, b) => {
      if (sortBy === 'name') return a.nama_material.localeCompare(b.nama_material);
      if (sortBy === 'stock_asc') return a.stok_saat_ini - b.stok_saat_ini;
      if (sortBy === 'value_desc')
        return b.stok_saat_ini * b.harga_satuan - a.stok_saat_ini * a.harga_satuan;
      return new Date(b.updated_at).getTime() - new Date(a.updated_at).getTime();
    });

    return list;
  }, [materials, search, categoryFilter, healthFilter, sortBy]);

  const totalPages = Math.max(1, Math.ceil(filtered.length / pageSize));
  const safePage = Math.min(page, totalPages);
  const paginated = filtered.slice((safePage - 1) * pageSize, safePage * pageSize);

  const renderHealthStatus = (material: Material) => {
    const health = getStockHealth(material);
    if (health === 'Habis') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600">
          <XCircle className="w-3.5 h-3.5 shrink-0" />
          Habis
        </span>
      );
    }
    if (health === 'Menipis') {
      return (
        <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700">
          <AlertTriangle className="w-3.5 h-3.5 shrink-0" />
          Menipis
        </span>
      );
    }
    return (
      <span className="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700">
        <CheckCircle2 className="w-3.5 h-3.5 shrink-0" />
        Aman
      </span>
    );
  };

  return (
    <div className="space-y-4">
      {/* Toolbar: Search, Multi-Filter, Sort, Add CTA */}
      <Card className="p-4">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-3">
          <div className="flex flex-col sm:flex-row items-stretch sm:items-center gap-2.5 flex-1">
            <div className="relative flex-1 min-w-[200px]">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2 pointer-events-none" />
              <input
                type="search"
                value={search}
                onChange={(e) => {
                  setSearch(e.target.value);
                  setPage(1);
                }}
                placeholder="Cari SKU, nama material, atau lokasi rak..."
                className="w-full min-h-[44px] md:min-h-[38px] pl-9 pr-3 text-sm md:text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:ring-2 focus:ring-blue-600/20 focus:border-blue-600"
              />
            </div>

            <select
              value={categoryFilter}
              onChange={(e) => {
                setCategoryFilter(e.target.value);
                setPage(1);
              }}
              aria-label="Filter kategori"
              className="min-h-[44px] md:min-h-[38px] px-3 text-sm md:text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-blue-600"
            >
              <option value="Semua">Semua Kategori</option>
              {categories.map((cat) => (
                <option key={cat.id} value={cat.name}>
                  {cat.name}
                </option>
              ))}
            </select>

            <select
              value={sortBy}
              onChange={(e) => setSortBy(e.target.value as SortKey)}
              aria-label="Urutkan material"
              className="min-h-[44px] md:min-h-[38px] px-3 text-sm md:text-xs bg-white border border-slate-200 rounded-lg text-slate-700 focus:outline-none focus:border-blue-600"
            >
              <option value="updated">Urutkan: Terbaru</option>
              <option value="stock_asc">Urutkan: Stok Terendah</option>
              <option value="name">Urutkan: Nama A–Z</option>
              <option value="value_desc">Urutkan: Valuasi Tertinggi</option>
            </select>
          </div>

          <div className="flex items-center justify-between sm:justify-end gap-2.5">
            {/* Segmented Health Filter */}
            <div className="flex items-center gap-1 p-1 bg-slate-100 rounded-lg overflow-x-auto">
              {(['Semua', 'Aman', 'Menipis', 'Habis'] as const).map((status) => (
                <button
                  key={status}
                  type="button"
                  onClick={() => {
                    setHealthFilter(status);
                    setPage(1);
                  }}
                  className={`px-2.5 py-1.5 text-xs font-medium rounded-md whitespace-nowrap transition-colors cursor-pointer ${
                    healthFilter === status
                      ? 'bg-white text-slate-900 shadow-xs'
                      : 'text-slate-600 hover:text-slate-900'
                  }`}
                >
                  {status}
                </button>
              ))}
            </div>

            {isAdmin && (
              <Button
                variant="primary"
                size="md"
                icon={<Plus className="w-4 h-4" />}
                onClick={onAddMaterial}
              >
                Tambah SKU
              </Button>
            )}
          </div>
        </div>
      </Card>

      {/* Desktop Data Table (>= 768px) */}
      <Card className="hidden md:block overflow-hidden">
        {paginated.length === 0 ? (
          <EmptyState
            title="Material Tidak Ditemukan"
            description="Ubah kata kunci pencarian atau filter kategori/status stok untuk melihat item lain."
            action={
              isAdmin ? (
                <Button size="sm" onClick={onAddMaterial} icon={<Plus className="w-4 h-4" />}>
                  Tambah Material Baru
                </Button>
              ) : undefined
            }
          />
        ) : (
          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse">
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-[11px] font-semibold text-slate-500">
                  <th className="py-3 px-4">Material & SKU</th>
                  <th className="py-3 px-4">Kategori & Lokasi Rak</th>
                  <th className="py-3 px-4 text-right">Stok Saat Ini</th>
                  <th className="py-3 px-4 text-right">Stok Min</th>
                  <th className="py-3 px-4">Kondisi</th>
                  <th className="py-3 px-4 text-right">Valuasi</th>
                  <th className="py-3 px-4 text-right">Aksi Cepat</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200 text-xs">
                {paginated.map((mat) => (
                  <tr
                    key={mat.id}
                    className={`hover:bg-slate-50 transition-colors ${
                      mat.status === 'Nonaktif' ? 'opacity-60' : ''
                    }`}
                  >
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
                          <p className="text-[11px] text-slate-500 font-mono">
                            {mat.kode_sku}
                            {mat.status === 'Nonaktif' ? ' · Nonaktif' : ''}
                          </p>
                        </div>
                      </div>
                    </td>
                    <td className="py-2.5 px-4">
                      <p className="font-medium text-slate-800">{mat.kategori}</p>
                      <p className="text-[11px] font-mono text-slate-500">{mat.lokasi_rak}</p>
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums font-semibold text-slate-900">
                      {formatNumber(mat.stok_saat_ini)} {mat.satuan}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-500">
                      {formatNumber(mat.stok_minimum)} {mat.satuan}
                    </td>
                    <td className="py-2.5 px-4 whitespace-nowrap">
                      {renderHealthStatus(mat)}
                    </td>
                    <td className="py-2.5 px-4 text-right font-mono tabular-nums text-slate-700">
                      {formatCurrencyIDR(mat.stok_saat_ini * mat.harga_satuan)}
                    </td>
                    <td className="py-2.5 px-4">
                      <div className="flex items-center justify-end gap-1">
                        <button
                          type="button"
                          onClick={() => onQuickTransaction('in', mat.id)}
                          disabled={mat.status !== 'Aktif'}
                          title="Catat Barang Masuk"
                          className="p-1.5 rounded-md text-emerald-700 hover:bg-emerald-50 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowDownToLine className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onQuickTransaction('out', mat.id)}
                          disabled={mat.status !== 'Aktif' || mat.stok_saat_ini <= 0}
                          title="Catat Barang Keluar"
                          className="p-1.5 rounded-md text-amber-700 hover:bg-amber-50 disabled:opacity-30 cursor-pointer"
                        >
                          <ArrowUpFromLine className="w-4 h-4" />
                        </button>
                        <button
                          type="button"
                          onClick={() => onViewLedger(mat.id)}
                          title="Lihat Kartu Stok"
                          className="p-1.5 rounded-md text-slate-600 hover:bg-slate-100 cursor-pointer"
                        >
                          <History className="w-4 h-4" />
                        </button>
                        {isAdmin && (
                          <>
                            <button
                              type="button"
                              onClick={() => onEditMaterial(mat)}
                              title="Edit Material"
                              className="p-1.5 rounded-md text-blue-600 hover:bg-blue-50 cursor-pointer"
                            >
                              <Edit3 className="w-4 h-4" />
                            </button>
                            <button
                              type="button"
                              onClick={() => onDeleteMaterial(mat)}
                              title="Hapus Material"
                              className="p-1.5 rounded-md text-red-600 hover:bg-red-50 cursor-pointer"
                            >
                              <Trash2 className="w-4 h-4" />
                            </button>
                          </>
                        )}
                      </div>
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </Card>

      {/* Mobile Card List View (< 768px) — Zero Horizontal Scroll & 44px+ Touch Targets */}
      <div className="md:hidden space-y-3">
        {paginated.length === 0 ? (
          <Card>
            <EmptyState
              title="Material Tidak Ditemukan"
              description="Coba ubah filter atau kata kunci pencarian SKU."
            />
          </Card>
        ) : (
          paginated.map((mat) => (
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
                  <div className="flex items-center justify-between gap-2">
                    <span className="text-[11px] font-mono text-slate-500">{mat.kode_sku}</span>
                    {renderHealthStatus(mat)}
                  </div>
                  <h3 className="text-sm font-semibold text-slate-900 mt-0.5 leading-snug">
                    {mat.nama_material}
                  </h3>
                  <p className="text-xs text-slate-500 mt-0.5">
                    {mat.kategori} · <span className="font-mono">{mat.lokasi_rak}</span>
                  </p>
                </div>
              </div>

              <div className="mt-3 pt-3 border-t border-slate-100 flex items-center justify-between text-xs">
                <div>
                  <span className="text-slate-500">Stok Tersedia: </span>
                  <strong className="font-mono tabular-nums text-slate-900 text-sm">
                    {formatNumber(mat.stok_saat_ini)} {mat.satuan}
                  </strong>
                </div>
                <span className="font-mono tabular-nums text-slate-500">
                  Min {formatNumber(mat.stok_minimum)}
                </span>
              </div>

              <div className="mt-3 grid grid-cols-3 gap-2">
                <button
                  type="button"
                  disabled={mat.status !== 'Aktif'}
                  onClick={() => onQuickTransaction('in', mat.id)}
                  className="min-h-[44px] rounded-lg bg-emerald-50 border border-emerald-200 text-emerald-800 text-xs font-semibold flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer"
                >
                  <ArrowDownToLine className="w-3.5 h-3.5" />
                  Masuk
                </button>
                <button
                  type="button"
                  disabled={mat.status !== 'Aktif' || mat.stok_saat_ini <= 0}
                  onClick={() => onQuickTransaction('out', mat.id)}
                  className="min-h-[44px] rounded-lg bg-amber-50 border border-amber-200 text-amber-800 text-xs font-semibold flex items-center justify-center gap-1 disabled:opacity-40 cursor-pointer"
                >
                  <ArrowUpFromLine className="w-3.5 h-3.5" />
                  Keluar
                </button>
                <button
                  type="button"
                  onClick={() => (isAdmin ? onEditMaterial(mat) : onViewLedger(mat.id))}
                  className="min-h-[44px] rounded-lg bg-slate-100 border border-slate-200 text-slate-800 text-xs font-semibold flex items-center justify-center gap-1 cursor-pointer"
                >
                  {isAdmin ? <Edit3 className="w-3.5 h-3.5" /> : <History className="w-3.5 h-3.5" />}
                  {isAdmin ? 'Kelola' : 'Kartu'}
                </button>
              </div>
            </Card>
          ))
        )}
      </div>

      {/* Pagination Bar */}
      {filtered.length > pageSize && (
        <div className="flex items-center justify-between px-2 py-1 text-xs text-slate-600">
          <span className="tabular-nums">
            Menampilkan {(safePage - 1) * pageSize + 1}–
            {Math.min(safePage * pageSize, filtered.length)} dari {filtered.length} material
          </span>
          <div className="flex items-center gap-1.5">
            <Button
              size="sm"
              variant="secondary"
              disabled={safePage <= 1}
              onClick={() => setPage((p) => Math.max(1, p - 1))}
              icon={<ChevronLeft className="w-4 h-4" />}
            >
              Prev
            </Button>
            <span className="px-2 font-mono tabular-nums">
              {safePage}/{totalPages}
            </span>
            <Button
              size="sm"
              variant="secondary"
              disabled={safePage >= totalPages}
              onClick={() => setPage((p) => Math.min(totalPages, p + 1))}
            >
              Next
              <ChevronRight className="w-4 h-4" />
            </Button>
          </div>
        </div>
      )}
    </div>
  );
}
