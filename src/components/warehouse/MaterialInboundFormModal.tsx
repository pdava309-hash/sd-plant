import React, { useEffect, useMemo, useRef, useState } from 'react';
import { QrCode } from 'lucide-react';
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

const FIELD =
  'w-full min-h-[44px] md:min-h-[36px] px-3 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/10 disabled:bg-slate-50';
const LOCKED =
  'w-full min-h-[44px] md:min-h-[36px] px-3 text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-lg focus:outline-none';
const LABEL = 'block text-[11px] font-medium text-slate-500 mb-1';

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

  const activeMaterials = useMemo(
    () => materials.filter((m) => m.status === 'Aktif'),
    [materials]
  );

  /** Material terdaftar (cocok persis dengan Qcode atau nama). */
  const selected = useMemo(
    () => activeMaterials.find((m) => m.id === selectedId) ?? null,
    [activeMaterials, selectedId]
  );

  const trimmedQuery = query.trim();
  /** Tidak cocok dengan material terdaftar → nama & deskripsi diisi manual. */
  const isNew = !selected;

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
  const unit: string = selected?.satuan ?? newUnit;
  const currentStock = selected ? selected.stok_saat_ini : trimmedQuery ? 0 : null;
  const totalActual =
    currentStock !== null ? addStock(currentStock, qtyValid ? parsedQty : 0) : null;

  const canSubmit =
    trimmedQuery.length > 0 &&
    (Boolean(selected) || newName.trim().length > 0) &&
    qtyValid &&
    Boolean(txDate);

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
      subtitle="Isi Qcode, nama, dan deskripsi material."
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
              variant="emerald"
              onClick={handleSubmit}
              loading={submitting}
              disabled={!canSubmit}
            >
              Simpan
            </Button>
          </div>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-3.5">
        {/* Qcode */}
        <div>
          <div className="flex items-center justify-between mb-1">
            <label className="text-[11px] font-medium text-slate-500">Qcode</label>
            {trimmedQuery && (
              <span
                className={`text-[10px] font-semibold px-1.5 py-0.5 rounded ${
                  selected ? 'bg-emerald-50 text-emerald-700' : 'bg-blue-50 text-blue-700'
                }`}
              >
                {selected ? 'Terdaftar' : 'Material baru'}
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
                onChange={(e) => handleQueryChange(e.target.value)}
                onFocus={() => setSuggestOpen(true)}
                onBlur={() => window.setTimeout(() => setSuggestOpen(false), 150)}
                onKeyDown={(e) => {
                  if (e.key === 'Enter') {
                    e.preventDefault();
                    if (!selected && suggestions[0] && trimmedQuery) pickMaterial(suggestions[0]);
                  }
                }}
                placeholder="Ketik atau scan Qcode"
                className={`${FIELD} font-mono ${query ? 'uppercase' : ''}`}
              />

              {suggestOpen && !selected && trimmedQuery && suggestions.length > 0 && (
                <ul className="absolute left-0 right-0 mt-1 bg-white border border-slate-200 rounded-lg shadow-lg overflow-hidden z-20 divide-y divide-slate-100">
                  {suggestions.map((mat) => (
                    <li key={mat.id}>
                      <button
                        type="button"
                        onMouseDown={(e) => {
                          e.preventDefault();
                          pickMaterial(mat);
                        }}
                        className="w-full px-3 py-2 text-left hover:bg-slate-50 cursor-pointer"
                      >
                        <p className="text-xs font-medium text-slate-900 truncate">
                          {mat.nama_material}
                        </p>
                        <p className="text-[11px] font-mono text-slate-400">{mat.qcode}</p>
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

        {/* Nama */}
        <div>
          <label className={LABEL}>Nama Material</label>
          {selected ? (
            <input type="text" readOnly tabIndex={-1} value={selected.nama_material} className={LOCKED} />
          ) : (
            <input
              type="text"
              value={newName}
              onChange={(e) => setNewName(e.target.value)}
              placeholder="Nama material"
              className={FIELD}
            />
          )}
        </div>

        {/* Deskripsi */}
        <div>
          <label className={LABEL}>Deskripsi</label>
          {selected ? (
            <textarea
              readOnly
              tabIndex={-1}
              rows={2}
              value={selected.deskripsi || '-'}
              className="w-full px-3 py-2 text-sm text-slate-600 bg-slate-50 border border-slate-200 rounded-lg resize-none focus:outline-none"
            />
          ) : (
            <textarea
              rows={2}
              value={newDesc}
              onChange={(e) => setNewDesc(e.target.value)}
              placeholder="Deskripsi (opsional)"
              className="w-full px-3 py-2 text-sm text-slate-900 bg-white border border-slate-200 rounded-lg resize-none placeholder:text-slate-400 focus:outline-none focus:border-blue-600 focus:ring-2 focus:ring-blue-600/10"
            />
          )}
        </div>

        {/* Jumlah + satuan */}
        <div className="grid grid-cols-2 gap-3">
          <div>
            <label className={LABEL}>Jumlah Masuk</label>
            <input
              ref={qtyRef}
              type="number"
              inputMode="decimal"
              min="0"
              step="any"
              value={qty}
              onChange={(e) => setQty(e.target.value)}
              placeholder="0"
              className={`${FIELD} font-mono tabular-nums`}
            />
          </div>
          <div>
            <label className={LABEL}>Satuan</label>
            {selected ? (
              <input type="text" readOnly tabIndex={-1} value={selected.satuan} className={LOCKED} />
            ) : (
              <select
                value={newUnit}
                onChange={(e) => setNewUnit(e.target.value as MaterialUnit)}
                className={FIELD}
              >
                {UNIT_OPTIONS.map((u) => (
                  <option key={u} value={u}>
                    {u}
                  </option>
                ))}
              </select>
            )}
          </div>
        </div>

        {/* Tanggal */}
        <div>
          <label className={LABEL}>Tanggal Masuk</label>
          <input
            type="datetime-local"
            required
            value={txDate}
            onChange={(e) => setTxDate(e.target.value)}
            className={`${FIELD} tabular-nums`}
          />
        </div>

        {/* Ringkasan stok */}
        {totalActual !== null && currentStock !== null && (
          <div className="flex items-center justify-between rounded-lg bg-slate-50 px-3 py-2 text-xs">
            <span className="text-slate-500">Stok</span>
            <span className="font-mono tabular-nums text-slate-600">
              {formatNumber(currentStock)}
              <span className="mx-1.5 text-slate-300">→</span>
              <strong className={qtyValid ? 'text-emerald-700' : 'text-slate-900'}>
                {formatNumber(totalActual)}
              </strong>{' '}
              {unit}
            </span>
          </div>
        )}
      </form>
    </Modal>
  );
}