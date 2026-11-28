import React, { useEffect, useMemo, useRef, useState } from 'react';
import { QrCode } from 'lucide-react';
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

/** Format tanggal lokal untuk <input type="datetime-local"> (bukan UTC). */
function toLocalInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

// Hindari hasil seperti 0.3 - 0.1 = 0.19999999999999998
function subtractStock(current: number, taken: number): number {
  return Math.round((current - taken) * 1_000_000) / 1_000_000;
}

const FIELD =
  'w-full min-h-[44px] md:min-h-[36px] px-3 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/10';
const LOCKED =
  'w-full min-h-[44px] md:min-h-[36px] px-3 text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-lg placeholder:text-slate-400 focus:outline-none';
const LABEL = 'block text-[11px] font-medium text-slate-500 mb-1';

/** Form Material Keluar: cukup ketik Qcode atau nama material, data lain terisi otomatis. */
export function TransactionFormModal({
  open,
  onClose,
  initialMaterialId,
  materials,
  user,
  onRequestScanner,
  onSuccess,
  onError,
}: TransactionFormModalProps) {
  const [query, setQuery] = useState('');
  const [qty, setQty] = useState('');
  const [taker, setTaker] = useState('');
  const [area, setArea] = useState('');
  const [txDate, setTxDate] = useState('');
  const [referenceNo, setReferenceNo] = useState('');
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [submitting, setSubmitting] = useState(false);
  const qtyRef = useRef<HTMLInputElement>(null);

  const activeMaterials = useMemo(
    () => materials.filter((m) => m.status === 'Aktif'),
    [materials]
  );

  const q = query.trim().toLowerCase();

  const matches = useMemo(
    () =>
      q
        ? activeMaterials.filter(
            (m) =>
              m.qcode.toLowerCase().includes(q) || m.nama_material.toLowerCase().includes(q)
          )
        : [],
    [activeMaterials, q]
  );

  /**
   * Material terpilih otomatis jika teks cocok persis dengan Qcode / nama,
   * atau hanya ada satu material yang cocok (minimal 2 karakter).
   */
  const selected = useMemo(() => {
    if (!q) return null;
    const exact =
      activeMaterials.find((m) => m.qcode.toLowerCase() === q) ??
      activeMaterials.find((m) => m.nama_material.toLowerCase() === q);
    if (exact) return exact;
    if (q.length >= 2 && matches.length === 1) return matches[0];
    return null;
  }, [activeMaterials, matches, q]);

  // Reset form hanya saat modal dibuka, supaya input tidak terhapus saat data realtime dimuat ulang
  useEffect(() => {
    if (!open) return;
    const preset = initialMaterialId
      ? materials.find((m) => m.id === initialMaterialId && m.status === 'Aktif')
      : undefined;
    setQuery(preset?.qcode ?? '');
    setQty('');
    setTaker('');
    setArea('');
    setSuggestOpen(false);
    setReferenceNo(generateReferenceNo('OUT'));
    setTxDate(toLocalInputValue(new Date()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialMaterialId]);

  const parsedQty = Number(qty);
  const qtyValid = qty.trim() !== '' && Number.isFinite(parsedQty) && parsedQty > 0;
  const available = selected?.stok_saat_ini ?? null;
  const overStock = selected !== null && qtyValid && parsedQty > selected.stok_saat_ini;
  const remaining =
    selected && qtyValid && !overStock ? subtractStock(selected.stok_saat_ini, parsedQty) : null;

  const canSubmit =
    Boolean(selected) &&
    qtyValid &&
    !overStock &&
    taker.trim().length > 0 &&
    area.trim().length > 0 &&
    Boolean(txDate);

  const pickMaterial = (mat: Material) => {
    setQuery(mat.qcode);
    setSuggestOpen(false);
    window.setTimeout(() => qtyRef.current?.focus(), 0);
  };

  const handleSubmit = async (e?: React.SyntheticEvent) => {
    e?.preventDefault();

    if (!selected) {
      onError('Ketik Qcode atau nama material yang terdaftar.');
      return;
    }
    if (!qtyValid) {
      onError('Jumlah keluar harus lebih dari 0.');
      return;
    }
    if (overStock) {
      onError(
        `Jumlah melebihi stok tersedia (${formatNumber(selected.stok_saat_ini)} ${selected.satuan}).`
      );
      return;
    }
    if (!taker.trim()) {
      onError('Nama pengambil wajib diisi.');
      return;
    }
    if (!area.trim()) {
      onError('Area penggunaan wajib diisi.');
      return;
    }
    if (!txDate) {
      onError('Tanggal material keluar wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      await warehouseService.submitBatchTransaction(
        {
          transaction_type: 'out',
          reference_no: referenceNo,
          // Area penggunaan tampil di kolom "Area Penggunaan" pada riwayat
          party_name: area.trim(),
          transaction_date: new Date(txDate).toISOString(),
          // Nama pengambil disimpan di catatan transaksi
          notes: `Pengambil: ${taker.trim()}`,
          items: [{ material_id: selected.id, quantity: parsedQty }],
        },
        user
      );
      onSuccess('out', 1);
      onClose();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal memproses material keluar.');
    } finally {
      setSubmitting(false);
    }
  };

  const unit = selected?.satuan ?? '';
  const outOfStock = selected !== null && selected.stok_saat_ini <= 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Catat Material Keluar"
      subtitle="Ketik Qcode atau nama material, data lainnya terisi otomatis."
      maxWidth="md"
      footer={
        <div className="flex items-center justify-between gap-3">
          <p className="text-[11px] text-slate-400 truncate">
            <span className="font-mono">{referenceNo}</span>
          </p>
          <div className="flex items-center gap-2">
            <Button variant="secondary" onClick={onClose} disabled={submitting}>
              Batal
            </Button>
            <Button
              variant="amber"
              onClick={handleSubmit}
              loading={submitting}
              disabled={!canSubmit}
            >
              Keluarkan
            </Button>
          </div>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {/* Qcode atau nama */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-[11px] font-medium text-slate-500">
              Qcode atau Nama Material
            </label>
            {q && (
              <span
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                  selected ? 'bg-emerald-50 text-emerald-700' : 'bg-slate-100 text-slate-500'
                }`}
              >
                {selected
                  ? 'Ditemukan'
                  : matches.length > 1
                  ? `${matches.length} cocok`
                  : 'Tidak ditemukan'}
              </span>
            )}
          </div>
          <div className="flex items-center gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                autoComplete="off"
                autoFocus={!initialMaterialId}
                value={query}
                onChange={(e) => {
                  setQuery(e.target.value);
                  setSuggestOpen(true);
                }}
                onFocus={() => setSuggestOpen(true)}
                onBlur={() => window.setTimeout(() => setSuggestOpen(false), 150)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (!selected && matches[0]) pickMaterial(matches[0]);
                  }
                }}
                placeholder="Ketik atau scan Qcode / nama material"
                className={FIELD}
              />

              {suggestOpen && !selected && matches.length > 0 && (
                <ul className="absolute left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden z-20 divide-y divide-slate-100">
                  {matches.slice(0, 6).map((mat) => (
                    <li key={mat.id}>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          pickMaterial(mat);
                        }}
                        className="w-full px-3 py-2 text-left hover:bg-slate-50 cursor-pointer flex items-center justify-between gap-3"
                      >
                        <span className="min-w-0">
                          <span className="block text-xs font-medium text-slate-900 truncate">
                            {mat.nama_material}
                          </span>
                          <span className="block text-[11px] font-mono text-slate-400">
                            {mat.qcode}
                          </span>
                        </span>
                        <span className="shrink-0 text-[11px] font-mono tabular-nums text-slate-500">
                          {formatNumber(mat.stok_saat_ini)} {mat.satuan}
                        </span>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <button
              type="button"
              onClick={onRequestScanner}
              aria-label="Scan Qcode"
              className="shrink-0 min-h-[44px] min-w-[44px] md:min-h-[36px] md:min-w-[36px] flex items-center justify-center rounded-lg border border-slate-200 bg-white text-slate-600 hover:bg-slate-50 cursor-pointer"
            >
              <QrCode className="w-4 h-4" />
            </button>
          </div>
        </div>

        {/* Terisi otomatis: Qcode + Nama */}
        <div className="grid grid-cols-3 gap-3">
          <div>
            <label className={LABEL}>Qcode</label>
            <input
              type="text"
              readOnly
              tabIndex={-1}
              value={selected?.qcode ?? ''}
              placeholder="Otomatis"
              className={`${LOCKED} font-mono`}
            />
          </div>
          <div className="col-span-2">
            <label className={LABEL}>Nama Material</label>
            <input
              type="text"
              readOnly
              tabIndex={-1}
              value={selected?.nama_material ?? ''}
              placeholder="Otomatis"
              className={LOCKED}
            />
          </div>
        </div>

        <div>
          <label className={LABEL}>Deskripsi</label>
          <textarea
            readOnly
            tabIndex={-1}
            rows={2}
            value={selected ? selected.deskripsi || '-' : ''}
            placeholder="Otomatis"
            className="w-full px-3 py-2 text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-lg resize-none placeholder:text-slate-400 focus:outline-none"
          />
        </div>

        {/* Stok tersedia + jumlah keluar */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={LABEL}>Stok Tersedia</label>
            <input
              type="text"
              readOnly
              tabIndex={-1}
              value={available !== null ? `${formatNumber(available)} ${unit}` : ''}
              placeholder="Otomatis"
              className={`${LOCKED} font-mono tabular-nums ${
                outOfStock ? '!text-red-600 !bg-red-50 !border-red-200' : ''
              }`}
            />
          </div>
          <div>
            <label className={LABEL}>Jumlah Keluar{unit ? ` (${unit})` : ''}</label>
            <input
              ref={qtyRef}
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              placeholder="0"
              className={`${FIELD} font-mono tabular-nums ${
                overStock ? '!border-red-300 focus:!border-red-500' : ''
              }`}
            />
          </div>
        </div>
        {overStock && selected && (
          <p className="-mt-2 text-[11px] font-medium text-red-600">
            Melebihi stok tersedia ({formatNumber(selected.stok_saat_ini)} {selected.satuan}).
          </p>
        )}
        {outOfStock && !overStock && (
          <p className="-mt-2 text-[11px] font-medium text-red-600">Stok material ini habis.</p>
        )}

        {/* Pengambil + area */}
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
          <div>
            <label className={LABEL}>Nama Pengambil</label>
            <input
              type="text"
              value={taker}
              onChange={(e) => setTaker(e.target.value)}
              placeholder="Nama yang mengambil"
              className={FIELD}
            />
          </div>
          <div>
            <label className={LABEL}>Area Penggunaan</label>
            <input
              type="text"
              value={area}
              onChange={(e) => setArea(e.target.value)}
              placeholder="Contoh: Line Produksi A"
              className={FIELD}
            />
          </div>
        </div>

        {/* Tanggal */}
        <div>
          <label className={LABEL}>Tanggal Keluar</label>
          <input
            type="datetime-local"
            required
            value={txDate}
            onChange={(e) => setTxDate(e.target.value)}
            className={`${FIELD} tabular-nums`}
          />
        </div>

        {/* Ringkasan stok */}
        {selected && (
          <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs">
            <span className="text-slate-500">Stok setelah keluar</span>
            <span className="font-mono tabular-nums text-slate-600">
              {formatNumber(selected.stok_saat_ini)}
              <span className="mx-1.5 text-slate-300">→</span>
              <strong className={remaining !== null ? 'text-amber-700' : 'text-slate-900'}>
                {remaining !== null ? formatNumber(remaining) : '-'}
              </strong>{' '}
              {unit}
            </span>
          </div>
        )}
      </form>
    </Modal>
  );
}