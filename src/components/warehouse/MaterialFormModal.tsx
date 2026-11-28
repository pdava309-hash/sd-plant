import React, { useEffect, useState } from 'react';
import { Upload, Package } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import type { Category, Material, MaterialStatus, MaterialUnit } from '../../types/database';
import { warehouseService } from '../../lib/supabase/warehouseService';

interface MaterialFormModalProps {
  open: boolean;
  onClose: () => void;
  editingMaterial: Material | null;
  categories: Category[];
  onSaved: (material: Material, isEdit: boolean) => void;
  onError: (message: string) => void;
}

const UNITS: MaterialUnit[] = ['pcs', 'kg', 'liter', 'meter', 'roll', 'box', 'set', 'unit'];

export function MaterialFormModal({
  open,
  onClose,
  editingMaterial,
  categories,
  onSaved,
  onError,
}: MaterialFormModalProps) {
  const [kodeSku, setKodeSku] = useState('');
  const [namaMaterial, setNamaMaterial] = useState('');
  const [kategori, setKategori] = useState('Bahan Baku');
  const [satuan, setSatuan] = useState<MaterialUnit>('pcs');
  const [stokSaatIni, setStokSaatIni] = useState('0');
  const [stokMinimum, setStokMinimum] = useState('10');
  const [lokasiRak, setLokasiRak] = useState('ZONA-A / L01-R01');
  const [hargaSatuan, setHargaSatuan] = useState('0');
  const [status, setStatus] = useState<MaterialStatus>('Aktif');
  const [fotoMaterial, setFotoMaterial] = useState<string | null>(null);
  const [uploading, setUploading] = useState(false);
  const [saving, setSaving] = useState(false);

  useEffect(() => {
    if (!open) return;
    if (editingMaterial) {
      setKodeSku(editingMaterial.kode_sku);
      setNamaMaterial(editingMaterial.nama_material);
      setKategori(editingMaterial.kategori);
      setSatuan(editingMaterial.satuan);
      setStokSaatIni(String(editingMaterial.stok_saat_ini));
      setStokMinimum(String(editingMaterial.stok_minimum));
      setLokasiRak(editingMaterial.lokasi_rak);
      setHargaSatuan(String(editingMaterial.harga_satuan));
      setStatus(editingMaterial.status);
      setFotoMaterial(editingMaterial.foto_material ?? null);
    } else {
      setKodeSku(`SKU-MT-${Math.floor(1000 + Math.random() * 8999)}`);
      setNamaMaterial('');
      setKategori(categories[0]?.name ?? 'Bahan Baku');
      setSatuan('pcs');
      setStokSaatIni('0');
      setStokMinimum('10');
      setLokasiRak('ZONA-A / L01-R01');
      setHargaSatuan('0');
      setStatus('Aktif');
      setFotoMaterial(null);
    }
  }, [open, editingMaterial, categories]);

  const handlePhotoChange = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;
    setUploading(true);
    try {
      const url = await warehouseService.uploadMaterialPhoto(file);
      setFotoMaterial(url);
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal mengunggah foto.');
    } finally {
      setUploading(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!kodeSku.trim() || !namaMaterial.trim() || !lokasiRak.trim()) {
      onError('Kode SKU, Nama Material, dan Lokasi Rak wajib diisi.');
      return;
    }

    const parsedStock = Number(stokSaatIni);
    const parsedMin = Number(stokMinimum);
    const parsedPrice = Number(hargaSatuan);
    if (Number.isNaN(parsedStock) || parsedStock < 0) {
      onError('Stok saat ini tidak boleh negatif.');
      return;
    }
    if (Number.isNaN(parsedMin) || parsedMin < 0) {
      onError('Stok minimum tidak boleh negatif.');
      return;
    }

    setSaving(true);
    try {
      const saved = await warehouseService.saveMaterial(
        {
          kode_sku: kodeSku.trim().toUpperCase(),
          nama_material: namaMaterial.trim(),
          kategori,
          satuan,
          stok_saat_ini: parsedStock,
          stok_minimum: parsedMin,
          lokasi_rak: lokasiRak.trim().toUpperCase(),
          harga_satuan: Number.isNaN(parsedPrice) || parsedPrice < 0 ? 0 : parsedPrice,
          foto_material: fotoMaterial,
          status,
        },
        editingMaterial?.id
      );
      onSaved(saved, Boolean(editingMaterial));
      onClose();
    } catch (err) {
      onError(err instanceof Error ? err.message : 'Gagal menyimpan material.');
    } finally {
      setSaving(false);
    }
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title={editingMaterial ? 'Edit Master Material' : 'Tambah Material Baru'}
      subtitle="Lengkapi spesifikasi SKU, batas minimum reorder, dan lokasi rak gudang."
      maxWidth="lg"
      footer={
        <div className="flex items-center justify-end gap-2.5">
          <Button variant="secondary" onClick={onClose} disabled={saving}>
            Batal
          </Button>
          <Button variant="primary" onClick={handleSubmit} loading={saving}>
            {editingMaterial ? 'Simpan Perubahan' : 'Simpan Material'}
          </Button>
        </div>
      }
    >
      <form onSubmit={handleSubmit} className="space-y-4">
        <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Kode SKU (Unik)
            </label>
            <input
              type="text"
              required
              value={kodeSku}
              onChange={(e) => setKodeSku(e.target.value)}
              placeholder="SKU-BB-1001"
              className="w-full min-h-[44px] md:min-h-[38px] px-3 text-sm font-mono uppercase bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Lokasi Rak (Zona / Lorong / Rak)
            </label>
            <input
              type="text"
              required
              value={lokasiRak}
              onChange={(e) => setLokasiRak(e.target.value)}
              placeholder="ZONA-A / L01-R03"
              className="w-full min-h-[44px] md:min-h-[38px] px-3 text-sm font-mono uppercase bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>
        </div>

        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Nama Material
          </label>
          <input
            type="text"
            required
            value={namaMaterial}
            onChange={(e) => setNamaMaterial(e.target.value)}
            placeholder="Contoh: Baut Baja Hex M12 x 50mm"
            className="w-full min-h-[44px] md:min-h-[38px] px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
          />
        </div>

        <div className="grid grid-cols-2 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Kategori</label>
            <select
              value={kategori}
              onChange={(e) => setKategori(e.target.value)}
              className="w-full min-h-[44px] md:min-h-[38px] px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
            >
              {categories.map((c) => (
                <option key={c.id} value={c.name}>
                  {c.name}
                </option>
              ))}
            </select>
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">Satuan</label>
            <select
              value={satuan}
              onChange={(e) => setSatuan(e.target.value as MaterialUnit)}
              className="w-full min-h-[44px] md:min-h-[38px] px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
            >
              {UNITS.map((u) => (
                <option key={u} value={u}>
                  {u}
                </option>
              ))}
            </select>
          </div>

          <div className="col-span-2 sm:col-span-1">
            <label className="block text-xs font-medium text-slate-700 mb-1">Status</label>
            <select
              value={status}
              onChange={(e) => setStatus(e.target.value as MaterialStatus)}
              className="w-full min-h-[44px] md:min-h-[38px] px-3 text-sm bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
            >
              <option value="Aktif">Aktif</option>
              <option value="Nonaktif">Nonaktif</option>
            </select>
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-3 gap-4">
          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              {editingMaterial ? 'Stok Saat Ini (Read-only saat transaksi)' : 'Stok Awal'}
            </label>
            <input
              type="number"
              min="0"
              step="any"
              disabled={Boolean(editingMaterial)}
              value={stokSaatIni}
              onChange={(e) => setStokSaatIni(e.target.value)}
              className="w-full min-h-[44px] md:min-h-[38px] px-3 text-sm font-mono tabular-nums bg-white disabled:bg-slate-100 border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Stok Minimum (Reorder Point)
            </label>
            <input
              type="number"
              min="0"
              step="any"
              required
              value={stokMinimum}
              onChange={(e) => setStokMinimum(e.target.value)}
              className="w-full min-h-[44px] md:min-h-[38px] px-3 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>

          <div>
            <label className="block text-xs font-medium text-slate-700 mb-1">
              Harga Satuan (IDR)
            </label>
            <input
              type="number"
              min="0"
              step="100"
              value={hargaSatuan}
              onChange={(e) => setHargaSatuan(e.target.value)}
              className="w-full min-h-[44px] md:min-h-[38px] px-3 text-sm font-mono tabular-nums bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>
        </div>

        {/* Foto Material Upload */}
        <div className="pt-2">
          <label className="block text-xs font-medium text-slate-700 mb-2">
            Foto Material (Opsional · Supabase Storage)
          </label>
          <div className="flex items-center gap-4">
            {fotoMaterial ? (
              <img
                src={fotoMaterial}
                alt="Preview material"
                referrerPolicy="no-referrer"
                className="w-16 h-16 rounded-lg object-cover border border-slate-200 shrink-0"
              />
            ) : (
              <div className="w-16 h-16 rounded-lg bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 shrink-0">
                <Package className="w-6 h-6" />
              </div>
            )}
            <div className="flex items-center gap-2 flex-wrap">
              <label className="inline-flex items-center gap-2 px-3 py-2 rounded-lg border border-slate-300 bg-white text-xs font-medium text-slate-700 hover:bg-slate-50 cursor-pointer min-h-[44px] md:min-h-[36px]">
                <Upload className="w-4 h-4" />
                {uploading ? 'Mengunggah...' : 'Pilih Foto'}
                <input
                  type="file"
                  accept="image/*"
                  onChange={handlePhotoChange}
                  className="hidden"
                />
              </label>
              {fotoMaterial && (
                <button
                  type="button"
                  onClick={() => setFotoMaterial(null)}
                  className="text-xs text-red-600 hover:underline px-2 py-1 cursor-pointer"
                >
                  Hapus Foto
                </button>
              )}
            </div>
          </div>
        </div>
      </form>
    </Modal>
  );
}
