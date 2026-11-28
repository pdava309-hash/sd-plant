import React, { useEffect, useRef, useState } from 'react';
import {
  Camera,
  CameraOff,
  Search,
  ArrowDownToLine,
  ArrowUpFromLine,
  History,
  QrCode,
} from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import type { Material } from '../../types/database';
import { formatNumber } from '../../lib/utils';

interface ScannerModalProps {
  open: boolean;
  onClose: () => void;
  materials: Material[];
  onAction: (action: 'in' | 'out' | 'ledger', materialId: string) => void;
}

interface BarcodeDetectorLike {
  detect: (source: HTMLVideoElement) => Promise<Array<{ rawValue?: string }>>;
}

export function ScannerModal({ open, onClose, materials, onAction }: ScannerModalProps) {
  const videoRef = useRef<HTMLVideoElement>(null);
  const streamRef = useRef<MediaStream | null>(null);

  const [cameraActive, setCameraActive] = useState(false);
  const [cameraError, setCameraError] = useState<string | null>(null);
  const [skuInput, setSkuInput] = useState('');
  const [matchedMaterial, setMatchedMaterial] = useState<Material | null>(null);

  const stopCamera = () => {
    if (streamRef.current) {
      streamRef.current.getTracks().forEach((t) => t.stop());
      streamRef.current = null;
    }
    setCameraActive(false);
  };

  useEffect(() => {
    if (!open) {
      stopCamera();
      setSkuInput('');
      setMatchedMaterial(null);
      setCameraError(null);
    }
  }, [open]);

  const handleLookupCode = (code: string) => {
    setSkuInput(code);
    const trimmed = code.trim().toLowerCase();
    if (!trimmed) {
      setMatchedMaterial(null);
      return;
    }
    const found = materials.find(
      (m) =>
        m.kode_sku.toLowerCase() === trimmed ||
        m.kode_sku.toLowerCase().includes(trimmed) ||
        m.nama_material.toLowerCase().includes(trimmed)
    );
    setMatchedMaterial(found ?? null);
  };

  const startCamera = async () => {
    setCameraError(null);
    if (!navigator.mediaDevices?.getUserMedia) {
      setCameraError('Browser tidak mendukung akses kamera. Gunakan input SKU manual di bawah.');
      return;
    }

    try {
      const stream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: 'environment' },
      });
      streamRef.current = stream;
      if (videoRef.current) {
        videoRef.current.srcObject = stream;
        await videoRef.current.play();
      }
      setCameraActive(true);

      // Gunakan BarcodeDetector API native jika didukung browser
      const DetectorCtor = (
        window as unknown as {
          BarcodeDetector?: new (opts: { formats: string[] }) => BarcodeDetectorLike;
        }
      ).BarcodeDetector;

      if (DetectorCtor && videoRef.current) {
        const detector = new DetectorCtor({
          formats: ['qr_code', 'code_128', 'ean_13', 'code_39'],
        });
        const tick = async () => {
          if (!streamRef.current || !videoRef.current) return;
          try {
            const codes = await detector.detect(videoRef.current);
            if (codes.length > 0 && codes[0].rawValue) {
              handleLookupCode(codes[0].rawValue);
              stopCamera();
              return;
            }
          } catch {
            // Continue scanning frames
          }
          if (streamRef.current) {
            requestAnimationFrame(tick);
          }
        };
        requestAnimationFrame(tick);
      }
    } catch {
      setCameraError(
        'Izin kamera ditolak atau kamera tidak tersedia. Gunakan pencarian SKU cepat di bawah.'
      );
      stopCamera();
    }
  };

  const sampleMaterials = materials.slice(0, 4);

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Scan Kode SKU / QR Material"
      subtitle="Arahkan kamera HP ke label barcode rak atau ketik kode SKU secara cepat."
      maxWidth="md"
    >
      <div className="space-y-4">
        {/* Camera Viewport */}
        <div className="relative rounded-xl overflow-hidden bg-slate-950 border border-slate-800 aspect-[16/10] flex items-center justify-center">
          <video
            ref={videoRef}
            playsInline
            muted
            className={`w-full h-full object-cover ${cameraActive ? 'block' : 'hidden'}`}
          />

          {!cameraActive && (
            <div className="p-6 text-center space-y-3">
              <div className="w-12 h-12 rounded-xl bg-slate-900 border border-slate-800 flex items-center justify-center text-blue-400 mx-auto">
                <QrCode className="w-6 h-6" />
              </div>
              <p className="text-xs text-slate-300 max-w-xs mx-auto leading-relaxed">
                {cameraError || 'Aktifkan kamera belakang HP untuk memindai label QR/Barcode di rak gudang.'}
              </p>
              <Button
                variant="primary"
                size="sm"
                onClick={startCamera}
                icon={<Camera className="w-4 h-4" />}
              >
                Aktifkan Kamera
              </Button>
            </div>
          )}

          {cameraActive && (
            <>
              <div className="absolute inset-8 border-2 border-blue-400/80 rounded-xl pointer-events-none" />
              <button
                type="button"
                onClick={stopCamera}
                className="absolute bottom-3 right-3 px-3 py-1.5 rounded-lg bg-slate-900/85 text-white text-xs font-medium flex items-center gap-1.5 cursor-pointer"
              >
                <CameraOff className="w-3.5 h-3.5" />
                Matikan Kamera
              </button>
            </>
          )}
        </div>

        {/* Manual / Hardware Barcode Input */}
        <div>
          <label className="block text-xs font-medium text-slate-700 mb-1">
            Input Manual / Handheld Scanner
          </label>
          <div className="relative">
            <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
            <input
              type="text"
              value={skuInput}
              onChange={(e) => handleLookupCode(e.target.value)}
              placeholder="Ketik atau scan kode SKU (mis. SKU-BB-1001)..."
              autoFocus
              className="w-full min-h-[44px] pl-9 pr-3 text-sm font-mono bg-white border border-slate-300 rounded-lg focus:outline-none focus:border-blue-600"
            />
          </div>
        </div>

        {/* Quick Sample Tap Buttons */}
        <div>
          <p className="text-[11px] font-medium text-slate-500 mb-2">
            Simulasi Scan Label Rak Cepat:
          </p>
          <div className="grid grid-cols-2 gap-2">
            {sampleMaterials.map((mat) => (
              <button
                key={mat.id}
                type="button"
                onClick={() => handleLookupCode(mat.kode_sku)}
                className="min-h-[44px] px-3 py-2 text-left rounded-lg border border-slate-200 bg-slate-50 hover:bg-slate-100 transition-colors cursor-pointer"
              >
                <p className="text-xs font-mono font-semibold text-slate-900">{mat.kode_sku}</p>
                <p className="text-[11px] text-slate-500 truncate">{mat.nama_material}</p>
              </button>
            ))}
          </div>
        </div>

        {/* Matched Material Quick Action Card */}
        {matchedMaterial && (
          <div className="p-4 rounded-xl border border-blue-200 bg-blue-50/50 space-y-3">
            <div className="flex items-start justify-between gap-3">
              <div>
                <p className="text-xs font-mono font-semibold text-blue-700">
                  {matchedMaterial.kode_sku} · {matchedMaterial.lokasi_rak}
                </p>
                <h4 className="text-sm font-bold text-slate-900 mt-0.5">
                  {matchedMaterial.nama_material}
                </h4>
              </div>
              <div className="text-right shrink-0">
                <p className="text-[11px] text-slate-500">Stok</p>
                <p className="text-base font-mono tabular-nums font-bold text-slate-900">
                  {formatNumber(matchedMaterial.stok_saat_ini)} {matchedMaterial.satuan}
                </p>
              </div>
            </div>

            <div className="grid grid-cols-3 gap-2">
              <Button
                variant="emerald"
                size="sm"
                onClick={() => {
                  onAction('in', matchedMaterial.id);
                  onClose();
                }}
                icon={<ArrowDownToLine className="w-3.5 h-3.5" />}
              >
                Masuk
              </Button>
              <Button
                variant="amber"
                size="sm"
                disabled={matchedMaterial.stok_saat_ini <= 0}
                onClick={() => {
                  onAction('out', matchedMaterial.id);
                  onClose();
                }}
                icon={<ArrowUpFromLine className="w-3.5 h-3.5" />}
              >
                Keluar
              </Button>
              <Button
                variant="secondary"
                size="sm"
                onClick={() => {
                  onAction('ledger', matchedMaterial.id);
                  onClose();
                }}
                icon={<History className="w-3.5 h-3.5" />}
              >
                Kartu Stok
              </Button>
            </div>
          </div>
        )}
      </div>
    </Modal>
  );
}
