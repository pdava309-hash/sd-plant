import React, { useEffect, useMemo, useRef, useState } from 'react';
import { QrCode, Sparkles } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import type { Material, MaterialUnit, Profile } from '../../types/database';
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

const UNIT_OPTIONS: MaterialUnit[] = ['pcs', 'kg', 'liter', 'meter', 'roll', 'box', 'set', 'unit'];

/** Format tanggal lokal untuk <input type="datetime-local"> (bukan UTC). */
function toLocalInputValue(date: Date): string {
  const pad = (n: number) => String(n).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}T${pad(
    date.getHours()
  )}:${pad(date.getMinutes())}`;
}

// Hindari hasil seperti 0.1 + 0.2 = 0.30000000000000004
function addStock(current: number, added: number): number {
  return Math.round((current + added) * 1_000_000) / 1_000_000;
}

const INPUT_CLASS =
  'w-full min-h-[44px] md:min-h-[38px] px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600';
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
  const [newName, setNewName] = useState('');
  const [newDesc, setNewDesc] = useState('');
  const [newUnit, setNewUnit] = useState<MaterialUnit>('pcs');
  const [qty, setQty] = useState('');
  const [txDate, setTxDate] = useState('');
  const [suggestOpen, setSuggestOpen] = useState(false);
  const [referenceNo, setReferenceNo] = useState('');
  const [submitting, setSubmitting] = useState(false);
  const qtyRef = useRef<HTMLInputElement>(null);
  const nameRef = useRef<HTMLInputElement>(null);

  const activeMaterials = useMemo(
    () => materials.filter((m) => m.status === 'Aktif'),
    [materials]
  );

  /** Material yang sudah terdaftar (cocok persis dengan Qcode atau nama). */
  const selected = useMemo(
    () => activeMaterials.find((m) => m.id === selectedId) ?? null,
    [activeMaterials, selectedId]
  );

  const trimmedQuery = query.trim();
  /** Qcode belum terdaftar → material baru, user mengisi nama & deskripsi. */
  const isNew = trimmedQuery.length > 0 && !selected;

  const suggestions = useMemo(() => {
    const q = trimmedQuery.toLowerCase();
    const list = q
      ? activeMaterials.filter(
          (m) =>
            m.qcode.toLowerCase().includes(q) || m.nama_material.toLowerCase().includes(q)
        )
      : activeMaterials;
    return list.slice(0, 6);
  }, [activeMaterials, trimmedQuery]);

  // Reset form setiap kali dibuka
  useEffect(() => {
    if (!open) return;
    const preset = initialMaterialId
      ? activeMaterials.find((m) => m.id === initialMaterialId)
      : undefined;
    setSelectedId(preset?.id ?? '');
    setQuery(preset?.qcode ?? '');
    setNewName('');
    setNewDesc('');
    setNewUnit('pcs');
    setQty('');
    setSuggestOpen(false);
    setReferenceNo(generateReferenceNo('IN'));
    setTxDate(toLocalInputValue(new Date()));
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [open, initialMaterialId]);

  const parsedQty = Number(qty);
  const qtyValid = qty.trim() !== '' && Number.isFinite(parsedQty) && parsedQty > 0;
  const currentStock = selected ? selected.stok_saat_ini : isNew ? 0 : null;
  const totalActual = currentStock !== null ? addStock(currentStock, qtyValid ? parsedQty : 0) : null;
  const unit = selected?.satuan ?? (isNew ? newUnit : '');

  const newMaterialReady = isNew && newName.trim().length > 0;
  const canSubmit = (Boolean(selected) || newMaterialReady) && qtyValid && Boolean(txDate);

  const handleQueryChange = (value: string) => {
    setQuery(value);
    setSuggestOpen(true);
    const q = value.trim().toLowerCase();
    const exact = q
      ? activeMaterials.find((m) => m.qcode.toLowerCase() === q) ??
        activeMaterials.find((m) => m.nama_material.toLowerCase() === q)
      : undefined;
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

    if (!trimmedQuery) {
      onError('Qcode wajib diisi.');
      return;
    }
    if (isNew && !newName.trim()) {
      onError('Qcode belum terdaftar. Isi nama material untuk mendaftarkannya.');
      return;
    }
    if (!qtyValid) {
      onError('Jumlah yang ditambahkan harus lebih dari 0.');
      return;
    }
    if (!txDate) {
      onError('Tanggal material masuk wajib diisi.');
      return;
    }

    setSubmitting(true);
    try {
      let target: Pick<Material, 'id' | 'qcode' | 'nama_material' | 'satuan' | 'stok_saat_ini'>;
      let createdNew = false;

      if (selected) {
        target = selected;
      } else {
        const qcode = trimmedQuery.toUpperCase();
        const existing = materials.find((m) => m.qcode.toUpperCase() === qcode);
        if (existing) {
          throw new Error(
            `Qcode ${qcode} sudah ada di Master Material (${existing.nama_material}) tetapi berstatus Nonaktif.`
          );
        }
        const created = await warehouseService.saveMaterial({
          qcode,
          nama_material: newName.trim(),
          deskripsi: newDesc.trim(),
          satuan: newUnit,
          stok_saat_ini: 0,
          stok_minimum: 0,
          harga_satuan: 0,
          foto_material: null,
          status: 'Aktif',
        });
        target = created;
        createdNew = true;
      }

      await warehouseService.submitBatchTransaction(
        {
          transaction_type: 'in',
          reference_no: referenceNo,
          party_name: '-',
          transaction_date: new Date(txDate).toISOString(),
          items: [{ material_id: target.id, quantity: parsedQty }],
        },
        user
      );

      onSuccess(
        `${createdNew ? 'Material baru didaftarkan. ' : ''}${target.nama_material} (${target.qcode}) bertambah ${formatNumber(
          parsedQty
        )} ${target.satuan}. Stok aktual sekarang ${formatNumber(
          addStock(createdNew ? 0 : target.stok_saat_ini, parsedQty)
        )} ${target.satuan}.`
      );
      onClose();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal mencatat material masuk.');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Catat Material Masuk"
      subtitle="Isi Qcode, nama material, dan deskripsi. Qcode yang sudah terdaftar terisi otomatis."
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
              disabled={!canSubmit}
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
                    else if (isNew) nameRef.current?.focus();
                  }
                }}
                placeholder="Ketik Qcode, atau Qcode baru"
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

          {isNew && (
            <p className="mt-1.5 flex items-center gap-1.5 text-xs text-blue-700">
              <Sparkles className="w-3.5 h-3.5 shrink-0" />
              Qcode belum terdaftar. Isi nama dan deskripsi di bawah, material akan didaftarkan
              otomatis.
            </p>
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">Nama Material</label>
          {selected ? (
            <input
              type="text"
              readOnly
              tabIndex={-1}
              value={selected.nama_material}
              className={READONLY_CLASS}
            />
          ) : (
            <input
              ref={nameRef}
              type="text"
              disabled={!isNew}
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder={isNew ? 'Nama material baru' : 'Terisi otomatis jika Qcode sudah terdaftar'}
              className={`${INPUT_CLASS} disabled:bg-slate-100 disabled:cursor-not-allowed`}
            />
          )}
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Deskripsi Material
          </label>
          {selected ? (
            <textarea
              readOnly
              tabIndex={-1}
              rows={2}
              value={selected.deskripsi || '-'}
              className="w-full p-3 text-sm bg-slate-100 text-slate-700 border border-slate-200 rounded-lg cursor-not-allowed focus:outline-none"
            />
          ) : (
            <textarea
              rows={2}
              disabled={!isNew}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder={isNew ? 'Deskripsi material baru (opsional)' : 'Terisi otomatis jika Qcode sudah terdaftar'}
              className="w-full p-3 text-sm bg-white disabled:bg-slate-100 disabled:cursor-not-allowed border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
            />
          )}
        </div>

        {isNew && (
          <div className="sm:w-1/3">
            <label className="block text-xs font-medium text-slate-700 mb-1">Satuan</label>
            <select
              value={newUnit}
              onChange={(e) => setNewUnit(e.target.value as MaterialUnit)}
              className={INPUT_CLASS}
            >
              {UNIT_OPTIONS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>
        )}

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Stok Saat Ini{unit ? ` (${unit})` : ''}
            </label>
            <input
              type="text"
              readOnly
              tabIndex={-1}
              value={currentStock !== null ? formatNumber(currentStock) : ''}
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
              disabled={!selected && !isNew}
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
            Tanggal Material Masuk
          </label>
          <input
            type="datetime-local"
            required
            value={txDate}
            onChange={(e) => setTxDate(e.target.value)}
            className={`${INPUT_CLASS} tabular-nums`}
          />
          <p className="text-[11px] text-slate-500 mt-1">
            Terisi waktu sekarang. Ubah jika material diterima di tanggal lain.
          </p>
        </div>
      </form>
    </Modal>
  );
}