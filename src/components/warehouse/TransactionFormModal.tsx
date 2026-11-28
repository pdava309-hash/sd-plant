import React, { useEffect, useMemo, useState } from 'react';
import {
  ArrowDownToLine,
  ArrowUpFromLine,
  Plus,
  Trash2,
  AlertCircle,
  QrCode,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import type { Material, Profile } from '../../types/database';
import { formatNumber, generateReferenceNo } from '../../lib/utils';
import { warehouseService } from '../../lib/supabase/warehouseService';

interface TransactionFormModalProps {
  open: boolean;
  onClose: () => void;
  initialType: 'in' | 'out';
  initialMaterialId?: string | null;
  lockType?: boolean;
  materials: Material[];
  user: Profile;
  onRequestScanner: () => void;
  onSuccess: (type: 'in' | 'out', count: number) => void;
  onError: (msg: string) => void;
}

interface LineRow {
  rowId: string;
  materialId: string;
  quantity: string;
}

export function TransactionFormModal({
  open,
  onClose,
  initialType,
  initialMaterialId,
  lockType = false,
  materials,
  user,
  onRequestScanner,
  onSuccess,
  onError,
}: TransactionFormModalProps) {
  const [txType, setTxType] = useState<'in' | 'out'>(initialType);
  const [referenceNo, setReferenceNo] = useState('');
  const [partyName, setPartyName] = useState('');
  const [txDate, setTxDate] = useState('');
  const [notes, setNotes] = useState('');
  const [rows, setRows] = useState<LineRow[]>([]);
  const [matSearch, setMatSearch] = useState('');
  const [submitting, setSubmitting] = useState(false);

  const activeMaterials = useMemo(
    () => materials.filter((m) => m.status === 'Aktif'),
    [materials]
  );

  const filteredMaterials = useMemo(() => {
    const q = matSearch.trim().toLowerCase();
    if (!q) return activeMaterials;
    return activeMaterials.filter(
      (m) =>
        m.qcode.toLowerCase().includes(q) ||
        m.nama_material.toLowerCase().includes(q) ||
        m.deskripsi.toLowerCase().includes(q)
    );
  }, [activeMaterials, matSearch]);

  useEffect(() => {
    if (!open) return;
    setTxType(initialType);
    setReferenceNo(generateReferenceNo(initialType === 'in' ? 'IN' : 'OUT'));
    setPartyName('');
    setTxDate(new Date().toISOString().slice(0, 16));
    setNotes('');
    setMatSearch('');

    const defaultMatId =
      initialMaterialId && activeMaterials.some((m) => m.id === initialMaterialId)
        ? initialMaterialId
        : activeMaterials[0]?.id ?? '';

    setRows([{ rowId: `row-${Date.now()}`, materialId: defaultMatId, quantity: '1' }]);
  }, [open, initialType, initialMaterialId, activeMaterials]);

  const handleTypeSwitch = (nextType: 'in' | 'out') => {
    setTxType(nextType);
    setReferenceNo(generateReferenceNo(nextType === 'in' ? 'IN' : 'OUT'));
  };

  const addRow = () => {
    const usedIds = new Set(rows.map((r) => r.materialId));
    const nextMat = activeMaterials.find((m) => !usedIds.has(m.id)) ?? activeMaterials[0];
    setRows((prev) => [
      ...prev,
      {
        rowId: `row-${Date.now()}-${Math.random().toString(36).slice(2, 6)}`,
        materialId: nextMat?.id ?? '',
        quantity: '1',
      },
    ]);
  };

  const removeRow = (rowId: string) => {
    if (rows.length <= 1) return;
    setRows((prev) => prev.filter((r) => r.rowId !== rowId));
  };

  const updateRow = (rowId: string, patch: Partial<LineRow>) => {
    setRows((prev) => prev.map((r) => (r.rowId === rowId ? { ...r, ...patch } : r)));
  };

  // Hitung total keluar per material untuk validasi multi-baris material yang sama
  const validationErrors = useMemo(() => {
    const errors: Record<string, string> = {};
    const outTotals = new Map<string, number>();

    rows.forEach((row) => {
      const qty = Number(row.quantity);
      if (!row.materialId) {
        errors[row.rowId] = 'Pilih material.';
        return;
      }
      if (Number.isNaN(qty) || qty <= 0) {
        errors[row.rowId] = 'Jumlah wajib lebih dari 0.';
        return;
      }
      if (txType === 'out') {
        const cumulative = (outTotals.get(row.materialId) ?? 0) + qty;
        outTotals.set(row.materialId, cumulative);
        const mat = materials.find((m) => m.id === row.materialId);
        if (mat && cumulative > mat.stok_saat_ini) {
          errors[row.rowId] = `Melebihi stok tersedia (${formatNumber(mat.stok_saat_ini)} ${mat.satuan}).`;
        }
      }
    });

    return errors;
  }, [rows, txType, materials]);

  const hasValidationErrors = Object.keys(validationErrors).length > 0;

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!referenceNo.trim()) {
      onError('Nomor referensi / Surat Jalan / Permintaan wajib diisi.');
      return;
    }
    if (!partyName.trim()) {
      onError(
        txType === 'in'
          ? 'Nama Supplier / Sumber barang wajib diisi.'
          : 'Tujuan / Divisi / Proyek penerima wajib diisi.'
      );
      return;
    }
    if (hasValidationErrors) {
      onError('Periksa kembali jumlah material. Stok keluar tidak boleh melebihi stok tersedia.');
      return;
    }

    setSubmitting(true);
    try {
      const items = rows.map((r) => ({
        material_id: r.materialId,
        quantity: Number(r.quantity),
      }));
      await warehouseService.submitBatchTransaction(
        {
          transaction_type: txType,
          reference_no: referenceNo.trim(),
          party_name: partyName.trim(),
          transaction_date: txDate ? new Date(txDate).toISOString() : new Date().toISOString(),
          notes: notes.trim() || undefined,
          items,
        },
        user
      );
      onSuccess(txType, items.length);
      onClose();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal memproses transaksi stok.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={txType === 'in' ? 'Catat Material Masuk' : 'Catat Material Keluar'}
      subtitle="Mendukung pencatatan multi-item dalam satu dokumen transaksi secara atomik."
      maxWidth="xl"
      footer={
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-slate-500 tabular-nums">
            {rows.length} item material dalam dokumen{' '}
            <span className="font-mono text-slate-700">{referenceNo}</span>
          </p>
          <div className="flex items-center justify-end gap-2.5">
            <Button variant="secondary" onClick={onClose} disabled={submitting}>
              Batal
            </Button>
            <Button
              variant={txType === 'in' ? 'emerald' : 'amber'}
              onClick={handleSubmit}
              loading={submitting}
              disabled={hasValidationErrors || rows.length === 0}
            >
              {txType === 'in' ? 'Simpan Material Masuk' : 'Keluarkan Barang'}
            </Button>
          </div>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-5">
        {/* Jenis transaksi: terkunci jika dibuka dari menu Masuk / Keluar */}
        {lockType ? (
          <div
            className={`min-h-[44px] px-4 py-2.5 rounded-xl border flex items-center gap-2.5 text-sm font-semibold ${
              txType === 'in'
                ? 'bg-emerald-50 border-emerald-200 text-emerald-800'
                : 'bg-amber-50 border-amber-200 text-amber-800'
            }`}
          >
            {txType === 'in' ? (
              <ArrowDownToLine className="w-4 h-4" />
            ) : (
              <ArrowUpFromLine className="w-4 h-4" />
            )}
            {txType === 'in' ? 'Material Masuk' : 'Material Keluar'}
          </div>
        ) : (
        <div className="grid grid-cols-2 gap-2 p-1 bg-slate-100 rounded-xl">
          <button
            type="button"
            onClick={() => handleTypeSwitch('in')}
            className={`min-h-[44px] rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              txType === 'in'
                ? 'bg-emerald-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ArrowDownToLine className="w-4 h-4" />
            Material Masuk
          </button>
          <button
            type="button"
            onClick={() => handleTypeSwitch('out')}
            className={`min-h-[44px] rounded-lg text-xs sm:text-sm font-semibold flex items-center justify-center gap-2 transition-colors cursor-pointer ${
              txType === 'out'
                ? 'bg-amber-600 text-white shadow-xs'
                : 'text-slate-600 hover:text-slate-900'
            }`}
          >
            <ArrowUpFromLine className="w-4 h-4" />
            Material Keluar
          </button>
        </div>
        )}

        {/* Document Header Fields */}
        <div className="grid grid-cols-1 sm:grid-cols-3 gap-3.5">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {txType === 'in' ? 'No. Surat Jalan / PO' : 'No. Referensi Permintaan'}
            </label>
            <input
              type="text"
              required
              value={referenceNo}
              onChange={(e) => setReferenceNo(e.target.value)}
              className="w-full min-h-[44px] md:min-h-[38px] px-3 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {txType === 'in' ? 'Nama Supplier / Sumber' : 'Tujuan / Divisi / Proyek'}
            </label>
            <input
              type="text"
              required
              value={partyName}
              onChange={(e) => setPartyName(e.target.value)}
              placeholder={
                txType === 'in'
                  ? 'Contoh: PT Baja Nusantara'
                  : 'Contoh: Line Produksi A / Proyek B'
              }
              className="w-full min-h-[44px] md:min-h-[38px] px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Tanggal & Waktu Transaksi
            </label>
            <input
              type="datetime-local"
              value={txDate}
              onChange={(e) => setTxDate(e.target.value)}
              className="w-full min-h-[44px] md:min-h-[38px] px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>
        </div>

        {/* Filter Material Dropdown + Scan Shortcut */}
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 pt-1 border-t border-slate-200">
          <div className="flex items-center gap-2 flex-1">
            <input
              type="search"
              value={matSearch}
              onChange={(e) => setMatSearch(e.target.value)}
              placeholder="Saring daftar nama material / Qcode..."
              className="flex-1 min-h-[40px] px-3 text-xs bg-slate-50 border border-slate-200 rounded-lg focus:bg-white focus:outline-none focus:border-blue-600"
            />
            <Button
              size="sm"
              variant="secondary"
              onClick={onRequestScanner}
              icon={<QrCode className="w-4 h-4" />}
            >
              Scan Qcode
            </Button>
          </div>
          <Button
            size="sm"
            variant="secondary"
            onClick={addRow}
            icon={<Plus className="w-4 h-4" />}
          >
            Tambah Baris Item
          </Button>
        </div>

        {/* Multi-Item Rows */}
        <div className="space-y-3">
          {rows.map((row, idx) => {
            const selectedMat = materials.find((m) => m.id === row.materialId);
            const rowError = validationErrors[row.rowId];

            return (
              <div
                key={row.rowId}
                className={`p-3.5 rounded-xl border ${
                  rowError ? 'border-red-300 bg-red-50/40' : 'border-slate-200 bg-slate-50/60'
                }`}
              >
                <div className="flex flex-col sm:flex-row sm:items-end gap-3">
                  <div className="flex-1 min-w-0">
                    <label className="block text-[11px] font-medium text-slate-600 mb-1">
                      Item #{idx + 1} · Pilih Material
                    </label>
                    <select
                      value={row.materialId}
                      onChange={(e) => updateRow(row.rowId, { materialId: e.target.value })}
                      className="w-full min-h-[44px] md:min-h-[38px] px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                    >
                      {(filteredMaterials.some((m) => m.id === row.materialId)
                        ? filteredMaterials
                        : selectedMat
                        ? [selectedMat, ...filteredMaterials]
                        : filteredMaterials
                      ).map((m) => (
                        <option key={m.id} value={m.id}>
                          {m.nama_material} ({m.qcode}) — Stok: {formatNumber(m.stok_saat_ini)}{' '}
                          {m.satuan}
                        </option>
                      ))}
                    </select>
                  </div>

                  <div className="flex items-end gap-2">
                    <div className="w-36 sm:w-40">
                      <label className="block text-[11px] font-medium text-slate-600 mb-1">
                        Jumlah ({selectedMat?.satuan ?? 'unit'})
                      </label>
                      <input
                        type="number"
                        min="0.01"
                        step="any"
                        required
                        value={row.quantity}
                        onChange={(e) => updateRow(row.rowId, { quantity: e.target.value })}
                        className="w-full min-h-[44px] md:min-h-[38px] px-3 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
                      />
                    </div>

                    {rows.length > 1 && (
                      <button
                        type="button"
                        onClick={() => removeRow(row.rowId)}
                        aria-label="Hapus baris item"
                        className="min-h-[44px] min-w-[44px] md:min-h-[38px] md:min-w-[38px] flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-500 hover:text-red-600 hover:border-red-200 cursor-pointer"
                      >
                        <Trash2 className="w-4 h-4" />
                      </button>
                    )}
                  </div>
                </div>

                {selectedMat && (
                  <div className="mt-2 flex items-center justify-between gap-2 text-[11px] text-slate-500">
                    <span className="truncate">{selectedMat.deskripsi}</span>
                    <span className="font-mono tabular-nums">
                      Stok saat ini: <strong>{formatNumber(selectedMat.stok_saat_ini)}</strong>{' '}
                      {selectedMat.satuan}
                    </span>
                  </div>
                )}

                {rowError && (
                  <div className="mt-2 flex items-center gap-1.5 text-xs font-medium text-red-600">
                    <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                    <span>{rowError}</span>
                  </div>
                )}
              </div>
            );
          })}
        </div>

        {/* Notes */}
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Catatan Transaksi (Opsional)
          </label>
          <textarea
            rows={2}
            value={notes}
            onChange={(e) => setNotes(e.target.value)}
            placeholder="Keterangan kondisi barang, nomor kendaraan, atau catatan proyek..."
            className="w-full p-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
          />
        </div>
      </form>
    </Modal>
  );
}