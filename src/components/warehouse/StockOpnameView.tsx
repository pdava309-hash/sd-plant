import React, { useMemo, useState } from 'react';
import { ClipboardCheck, Lock, Search, AlertTriangle, CheckCircle2 } from 'lucide-react';
import { Card, CardHeader } from '../ui/Card';
import { Button } from '../ui/Button';
import { EmptyState } from '../ui/EmptyState';
import type {
  AdjustmentReason,
  Material,
  Profile,
  StockTransaction,
} from '../../types/database';
import { formatDateTimeID, formatNumber, generateReferenceNo } from '../../lib/utils';
import { warehouseService } from '../../lib/supabase/warehouseService';

interface StockOpnameViewProps {
  materials: Material[];
  transactions: StockTransaction[];
  user: Profile;
  onSuccess: () => void;
  onError: (msg: string) => void;
}

const REASONS: AdjustmentReason[] = [
  'Selisih Hitung',
  'Rusak',
  'Hilang',
  'Koreksi Sistem',
];

export function StockOpnameView({
  materials,
  transactions,
  user,
  onSuccess,
  onError,
}: StockOpnameViewProps) {
  const isAdmin = user.role === 'admin';
  const activeMaterials = useMemo(
    () => materials.filter((m) => m.status === 'Aktif'),
    [materials]
  );

  const [search, setSearch] = useState('');
  const [selectedId, setSelectedId] = useState<string>(activeMaterials[0]?.id ?? '');
  const [physicalStock, setPhysicalStock] = useState<string>(
    String(activeMaterials[0]?.stok_saat_ini ?? 0)
  );
  const [reason, setReason] = useState<AdjustmentReason>('Selisih Hitung');
  const [referenceNo, setReferenceNo] = useState(() => generateReferenceNo('OPN'));
  const [notes, setNotes] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const selectedMaterial = useMemo(
    () => activeMaterials.find((m) => m.id === selectedId) ?? activeMaterials[0],
    [activeMaterials, selectedId]
  );

  const filteredList = useMemo(() => {
    const q = search.trim().toLowerCase();
    if (!q) return activeMaterials;
    return activeMaterials.filter(
      (m) =>
        m.kode_sku.toLowerCase().includes(q) ||
        m.nama_material.toLowerCase().includes(q) ||
        m.lokasi_rak.toLowerCase().includes(q)
    );
  }, [activeMaterials, search]);

  const opnameHistory = useMemo(
    () => transactions.filter((t) => t.transaction_type === 'adjustment'),
    [transactions]
  );

  const handleSelectMaterial = (mat: Material) => {
    setSelectedId(mat.id);
    setPhysicalStock(String(mat.stok_saat_ini));
  };

  const parsedPhysical = Number(physicalStock);
  const variance =
    selectedMaterial && !Number.isNaN(parsedPhysical)
      ? parsedPhysical - selectedMaterial.stok_saat_ini
      : 0;

  const handleCommitOpname = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!isAdmin) {
      onError('Hanya Admin Gudang yang diizinkan melakukan Stock Opname.');
      return;
    }
    if (!selectedMaterial) return;
    if (Number.isNaN(parsedPhysical) || parsedPhysical < 0) {
      onError('Jumlah stok fisik tidak valid atau negatif.');
      return;
    }
    if (variance === 0) {
      onError('Stok fisik sama dengan stok sistem (selisih 0). Tidak ada penyesuaian diperlukan.');
      return;
    }

    setSubmitting(true);
    try {
      await warehouseService.submitStockOpname(
        {
          material_id: selectedMaterial.id,
          physical_stock: parsedPhysical,
          reason,
          reference_no: referenceNo.trim() || generateReferenceNo('OPN'),
          notes: notes.trim() || undefined,
        },
        user
      );
      setReferenceNo(generateReferenceNo('OPN'));
      setNotes('');
      onSuccess();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menyimpan hasil Stock Opname.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="space-y-6">
      {!isAdmin && (
        <Card className="p-4 bg-amber-50 border-amber-200">
          <div className="flex items-start gap-3">
            <Lock className="w-5 h-5 text-amber-700 shrink-0 mt-0.5" />
            <div>
              <h2 className="text-sm font-semibold text-amber-900">
                Akses Terbatas — Khusus Admin / Manajer Gudang
              </h2>
              <p className="text-xs text-amber-800 mt-0.5 leading-relaxed">
                Anda masuk sebagai <strong>Staff Lapangan</strong>. Penyesuaian selisih stok
                (Stock Opname) memerlukan otorisasi Admin agar integritas audit tetap terjaga. Anda
                tetap dapat melihat riwayat penyesuaian di bawah ini.
              </p>
            </div>
          </div>
        </Card>
      )}

      <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-start">
        {/* Left: Material Picker */}
        <Card className="lg:col-span-5 overflow-hidden">
          <CardHeader
            title="Pilih Material Audit"
            subtitle="Cari berdasarkan kode SKU, nama, atau lokasi rak"
          />
          <div className="p-3 border-b border-slate-200">
            <div className="relative">
              <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
              <input
                type="search"
                value={search}
                onChange={(e) => setSearch(e.target.value)}
                placeholder="Cari SKU atau rak..."
                className="w-full min-h-[42px] md:min-h-[36px] pl-9 pr-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-blue-600"
              />
            </div>
          </div>
          <div className="divide-y divide-slate-200 max-h-[380px] overflow-y-auto">
            {filteredList.map((mat) => {
              const active = mat.id === selectedMaterial?.id;
              return (
                <button
                  key={mat.id}
                  type="button"
                  onClick={() => handleSelectMaterial(mat)}
                  className={`w-full px-4 py-3 text-left flex items-center justify-between gap-3 transition-colors cursor-pointer ${
                    active ? 'bg-blue-50' : 'hover:bg-slate-50'
                  }`}
                >
                  <div className="min-w-0">
                    <p className="text-xs font-mono text-slate-500">
                      {mat.kode_sku} · {mat.lokasi_rak}
                    </p>
                    <p
                      className={`text-xs font-semibold truncate mt-0.5 ${
                        active ? 'text-blue-900' : 'text-slate-900'
                      }`}
                    >
                      {mat.nama_material}
                    </p>
                  </div>
                  <span className="text-xs font-mono tabular-nums font-semibold text-slate-700 shrink-0">
                    {formatNumber(mat.stok_saat_ini)} {mat.satuan}
                  </span>
                </button>
              );
            })}
          </div>
        </Card>

        {/* Right: Opname Adjustment Form */}
        <Card className="lg:col-span-7 overflow-hidden">
          <CardHeader
            title="Form Penyesuaian Stok Fisik (Stock Opname)"
            subtitle="Bandingkan stok sistem dengan hasil hitung fisik di rak"
          />
          {!selectedMaterial ? (
            <EmptyState
              title="Belum Ada Material Dipilih"
              description="Pilih material dari daftar di sebelah kiri untuk memulai penyesuaian opname."
            />
          ) : (
            <form onSubmit={handleCommitOpname} className="p-5 space-y-5">
              <div className="p-4 rounded-xl bg-slate-50 border border-slate-200 flex flex-col sm:flex-row sm:items-center justify-between gap-3">
                <div>
                  <p className="text-xs font-mono text-slate-500">
                    {selectedMaterial.kode_sku} · {selectedMaterial.lokasi_rak}
                  </p>
                  <h3 className="text-sm font-semibold text-slate-900 mt-0.5">
                    {selectedMaterial.nama_material}
                  </h3>
                </div>
                <div className="text-left sm:text-right shrink-0">
                  <p className="text-[11px] text-slate-500">Stok Tercatat di Sistem</p>
                  <p className="text-xl font-bold font-mono tabular-nums text-slate-900">
                    {formatNumber(selectedMaterial.stok_saat_ini)} {selectedMaterial.satuan}
                  </p>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Stok Fisik Hasil Hitung ({selectedMaterial.satuan})
                  </label>
                  <input
                    type="number"
                    min="0"
                    step="any"
                    required
                    disabled={!isAdmin}
                    value={physicalStock}
                    onChange={(e) => setPhysicalStock(e.target.value)}
                    className="w-full min-h-[44px] px-3 text-base font-mono tabular-nums bg-white disabled:bg-slate-100 border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Alasan Penyesuaian (Wajib)
                  </label>
                  <select
                    disabled={!isAdmin}
                    value={reason}
                    onChange={(e) => setReason(e.target.value as AdjustmentReason)}
                    className="w-full min-h-[44px] px-3 text-sm bg-white disabled:bg-slate-100 border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                  >
                    {REASONS.map((r) => (
                      <option key={r} value={r}>
                        {r}
                      </option>
                    ))}
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 items-center">
                <div>
                  <label className="block text-xs font-medium text-slate-700 mb-1">
                    Nomor Berita Acara Opname
                  </label>
                  <input
                    type="text"
                    disabled={!isAdmin}
                    value={referenceNo}
                    onChange={(e) => setReferenceNo(e.target.value)}
                    className="w-full min-h-[44px] px-3 text-sm font-mono bg-white disabled:bg-slate-100 border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                  />
                </div>

                <div className="p-3 rounded-lg border border-slate-200 bg-slate-50 flex items-center justify-between">
                  <span className="text-xs font-medium text-slate-600">Selisih (Variance)</span>
                  <span
                    className={`text-base font-mono tabular-nums font-bold ${
                      variance === 0
                        ? 'text-slate-500'
                        : variance > 0
                        ? 'text-emerald-700'
                        : 'text-red-600'
                    }`}
                  >
                    {variance > 0 ? `+${formatNumber(variance)}` : formatNumber(variance)}{' '}
                    {selectedMaterial.satuan}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-xs font-medium text-slate-700 mb-1">
                  Catatan Audit Fisik
                </label>
                <textarea
                  rows={2}
                  disabled={!isAdmin}
                  value={notes}
                  onChange={(e) => setNotes(e.target.value)}
                  placeholder="Jelaskan temuan fisik di gudang (contoh: kemasan rusak, salah pencatatan sebelumnya)..."
                  className="w-full p-3 text-sm bg-white disabled:bg-slate-100 border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                />
              </div>

              <div className="flex items-center justify-end gap-3 pt-2 border-t border-slate-100">
                <Button
                  type="submit"
                  variant="primary"
                  disabled={!isAdmin || variance === 0}
                  loading={submitting}
                  icon={<ClipboardCheck className="w-4 h-4" />}
                >
                  Simpan Penyesuaian Stok
                </Button>
              </div>
            </form>
          )}
        </Card>
      </div>

      {/* Riwayat Stock Opname */}
      <Card className="overflow-hidden">
        <CardHeader
          title="Riwayat Audit & Penyesuaian Opname"
          subtitle="Catatan permanen selisih stok sistem vs hitung fisik"
        />
        {opnameHistory.length === 0 ? (
          <EmptyState
            title="Belum Ada Riwayat Opname"
            description="Setiap penyesuaian stok opname oleh Admin akan tercatat permanen di sini."
            icon={<CheckCircle2 className="w-6 h-6" />}
          />
        ) : (
          <div className="divide-y divide-slate-200">
            {opnameHistory.map((tx) => (
              <div
                key={tx.id}
                className="px-5 py-3.5 flex flex-col sm:flex-row sm:items-center justify-between gap-2"
              >
                <div className="min-w-0">
                  <div className="flex items-center gap-2 text-xs text-slate-500 flex-wrap">
                    <span className="font-mono font-medium text-slate-800">{tx.reference_no}</span>
                    <span aria-hidden="true">·</span>
                    <span className="inline-flex items-center gap-1 text-amber-700 font-semibold">
                      <AlertTriangle className="w-3.5 h-3.5" />
                      {tx.reason || 'Penyesuaian'}
                    </span>
                    <span aria-hidden="true">·</span>
                    <span>{tx.created_by_name}</span>
                  </div>
                  <p className="text-sm font-semibold text-slate-900 mt-0.5">
                    {tx.nama_material} ({tx.kode_sku})
                  </p>
                  {tx.notes && <p className="text-xs text-slate-500 mt-0.5">{tx.notes}</p>}
                </div>

                <div className="text-left sm:text-right shrink-0">
                  <p
                    className={`text-sm font-mono tabular-nums font-bold ${
                      tx.quantity >= 0 ? 'text-emerald-700' : 'text-red-600'
                    }`}
                  >
                    {tx.quantity >= 0 ? `+${formatNumber(tx.quantity)}` : formatNumber(tx.quantity)}{' '}
                    {tx.satuan}
                  </p>
                  <p className="text-[11px] font-mono tabular-nums text-slate-500">
                    {formatNumber(tx.balance_before)} → {formatNumber(tx.balance_after)} ·{' '}
                    {formatDateTimeID(tx.transaction_date)}
                  </p>
                </div>
              </div>
            ))}
          </div>
        )}
      </Card>
    </div>
  );
}
