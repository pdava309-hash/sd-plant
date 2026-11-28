import React, { useEffect, useMemo, useRef, useState } from 'react';
import { QrCode } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import type { Material, Profile } from '../../types/database';
import { formatNumber, generateReferenceNo } from '../../lib/utils';
import { warehouseService } from '../../lib/supabase/warehouseService';

interface MaterialInboundFormModalProps {
  open: boolean;
  onClose: () => void;
  initialMaterialId?: string | null;
  materials: Material[];
  user: Profile;
  onRequestScanner: () => void;
  onSuccess: (message: string) => void;
  onError: (message: string) => void;
}

const dateTimeFormatter = new Intl.DateTimeFormat('id-ID', {
  weekday: 'long',
  day: '2-digit',
  month: 'long',
  year: 'numeric',
  hour: '2-digit',
  minute: '2-digit',
  second: '2-digit',
  hour12: false,
});

// Hindari hasil seperti 0.1 + 0.2 = 0.30000000000000004
function addStock(current: number, added: number): number {
  return Math.round((current + added) * 1_000_000) / 1_000_000;
}

const READONLY_CLASS =
  'w-full min-h-[44px] md:min-h-[38px] px-3 text-sm bg-slate-100 text-slate-700 border border-slate-200 rounded-lg cursor-not-allowed focus:outline-none';

export function MaterialInboundFormModal({
  open,
  onClose,
  initialMaterialId,
  materials,
  user,
  onRequestScanner,
  onSuccess,
  onError,
}: MaterialInboundFormModalProps) {
  const [query, setQuery] = useState('');
  const [selectedId, setSelectedId] = useState('');
  const [qty, setQty] = useState('');
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [referenceNo, setReferenceNo] = useState('');
  const [now, setNow] = useState(() => new Date());
  const [submitting, setSubmitting] = useState(false);
  const qtyRef = useRef<HTMLInputElement>(null);

  const activeMaterials = useMemo(
    () => materials.filter((m) => m.status === 'Aktif'),
    [materials]
  );

  const selected = useMemo(
    () => activeMaterials.find((m) => m.id === selectedId) ?? null,
    [activeMaterials, selectedId]
  );

  const suggestions = useMemo(() => {
    const q = query.trim().toLowerCase();
    const list = q
      ? activeMaterials.filter(
          (m) =>
            m.qcode.toLowerCase().includes(q) || m.nama_material.toLowerCase().includes(q)
        )
      : activeMaterials;
    return list.slice(0, 6);
  }, [activeMaterials, query]);

  // Reset form setiap kali dibuka
  useEffect(() => {
    if (!open) return;
    const preset = initialMaterialId
      ? activeMaterials.find((m) => m.id === initialMaterialId)
      : undefined;
    setSelectedId(preset?.id ?? '');
    setQuery(preset?.qcode ?? '');
    setQty('');
    setSuggestOpen(false);
    setReferenceNo(generateReferenceNo('IN'));
    setNow(new Date());
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialMaterialId]);

  // Jam berjalan selama form terbuka
  useEffect(() => {
    if (!open) return;
    const timer = window.setInterval(() => setNow(new Date()), 1000);
    return () => window.clearInterval(timer);
  }, [open]);

  const parsedQty = Number(qty);
  const qtyValid = qty.trim() !== '' && Number.isFinite(parsedQty) && parsedQty > 0;
  const totalActual = selected
    ? addStock(selected.stok_saat_ini, qtyValid ? parsedQty : 0)
    : null;
  const unit = selected?.satuan ?? '';

  const handleQueryChange = (value: string) => {
    setQuery(value);
    setSuggestOpen(true);
    const exact = activeMaterials.find(
      (m) => m.qcode.toLowerCase() === value.trim().toLowerCase()
    );
    setSelectedId(exact?.id ?? '');
  };

  const pickMaterial = (mat: Material) => {
    setSelectedId(mat.id);
    setQuery(mat.qcode);
    setSuggestOpen(false);
    window.setTimeout(() => qtyRef.current?.focus(), 0);
  };

  const handleSubmit = async (e?: React.SyntheticEvent) => {
    e?.preventDefault();
    if (!selected) {
      onError('Isi Qcode dan pilih material terlebih dahulu.');
      return;
    }
    if (!qtyValid) {
      onError('Jumlah yang ditambahkan harus lebih dari 0.');
      return;
    }

    setSubmitting(true);
    try {
      await warehouseService.submitBatchTransaction(
        {
          transaction_type: 'in',
          reference_no: referenceNo,
          party_name: '-',
          // Waktu aktual saat tombol simpan ditekan
          transaction_date: new Date().toISOString(),
          items: [{ material_id: selected.id, quantity: parsedQty }],
        },
        user
      );
      onSuccess(
        `${selected.nama_material} (${selected.qcode}) bertambah ${formatNumber(parsedQty)} ${selected.satuan}. Stok aktual sekarang ${formatNumber(
          addStock(selected.stok_saat_ini, parsedQty)
        )} ${selected.satuan}.`
      );
      onClose();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal mencatat material masuk.');
    } finally {
      setSubmitting(false);
    }
  };

  const showNotFound = query.trim().length > 0 && !selected && suggestions.length === 0;

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Catat Material Masuk"
      subtitle="Isi Qcode, lalu masukkan jumlah material yang diterima."
      maxWidth="lg"
      footer={
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
          <p className="text-xs text-slate-500">
            No. dokumen <span className="font-mono text-slate-700">{referenceNo}</span>
          </p>
          <div className="flex items-center justify-end gap-2.5">
            <Button variant="secondary" onClick={onClose} disabled={submitting}>
              Batal
            </Button>
            <Button
              variant="emerald"
              onClick={handleSubmit}
              loading={submitting}
              disabled={!selected || !qtyValid}
            >
              Simpan Material Masuk
            </Button>
          </div>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        {/* Qcode + saran material */}
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Qcode</label>
          <div className="flex items-start gap-2">
            <div className="relative flex-1">
              <input
                type="text"
                autoComplete="off"
                autoFocus={!initialMaterialId}
                value={query}
                onChange={(e) => handleQueryChange(e.target.value)}
                onFocus={() => setSuggestOpen(true)}
                onBlur={() => window.setTimeout(() => setSuggestOpen(false), 150)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (!selected && suggestions[0]) pickMaterial(suggestions[0]);
                  }
                }}
                placeholder="Ketik Qcode atau nama material"
                className="w-full min-h-[44px] md:min-h-[38px] px-3 text-sm font-mono uppercase bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
              />

              {suggestOpen && !selected && suggestions.length > 0 && (
                <ul className="absolute left-0 right-0 mt-1 bg-white border border-slate-200 rounded-xl shadow-lg overflow-hidden z-20 divide-y divide-slate-100">
                  {suggestions.map((mat) => (
                    <li key={mat.id}>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          pickMaterial(mat);
                        }}
                        className="w-full px-3 py-2.5 text-left hover:bg-slate-50 cursor-pointer"
                      >
                        <p className="text-xs font-semibold text-slate-900 truncate">
                          {mat.nama_material}
                        </p>
                        <p className="text-[11px] font-mono text-slate-500">{mat.qcode}</p>
                      </button>
                    </li>
                  ))}
                </ul>
              )}
            </div>

            <Button
              variant="secondary"
              onClick={onRequestScanner}
              icon={<QrCode className="w-4 h-4" />}
            >
              Scan
            </Button>
          </div>
          {showNotFound && (
            <p className="text-xs text-red-600 mt-1">
              Qcode tidak ditemukan di Master Material.
            </p>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Nama Material</label>
          <input
            type="text"
            readOnly
            tabIndex={-1}
            value={selected?.nama_material ?? ''}
            placeholder="Terisi otomatis dari Qcode"
            className={READONLY_CLASS}
          />
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Deskripsi Material
          </label>
          <textarea
            readOnly
            tabIndex={-1}
            rows={2}
            value={selected ? selected.deskripsi || '-' : ''}
            placeholder="Terisi otomatis dari Qcode"
            className="w-full p-3 text-sm bg-slate-100 text-slate-700 border border-slate-200 rounded-lg cursor-not-allowed focus:outline-none"
          />
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Stok Saat Ini{unit ? ` (${unit})` : ''}
            </label>
            <input
              type="text"
              readOnly
              tabIndex={-1}
              value={selected ? formatNumber(selected.stok_saat_ini) : ''}
              placeholder="-"
              className={`${READONLY_CLASS} font-mono tabular-nums`}
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Jumlah Ditambahkan{unit ? ` (${unit})` : ''}
            </label>
            <input
              ref={qtyRef}
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              disabled={!selected}
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              placeholder="0"
              className="w-full min-h-[44px] md:min-h-[38px] px-3 text-sm font-mono tabular-nums bg-white disabled:bg-slate-100 border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Stok Aktual Setelah Ditambah{unit ? ` (${unit})` : ''}
            </label>
            <input
              type="text"
              readOnly
              tabIndex={-1}
              value={totalActual !== null ? formatNumber(totalActual) : ''}
              placeholder="-"
              className="w-full min-h-[44px] md:min-h-[38px] px-3 text-sm font-mono tabular-nums font-bold bg-emerald-50 text-emerald-800 border border-emerald-200 rounded-lg cursor-not-allowed focus:outline-none"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Tanggal & Jam Input
          </label>
          <input
            type="text"
            readOnly
            tabIndex={-1}
            value={dateTimeFormatter.format(now)}
            className={`${READONLY_CLASS} tabular-nums`}
          />
          <p className="text-[11px] text-slate-500 mt-1">
            Terisi otomatis dan tersimpan sesuai waktu saat Anda menekan Simpan.
          </p>
        </div>
      </form>
    </Modal>
  );
}
