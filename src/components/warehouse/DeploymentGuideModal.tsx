import React, { useState } from 'react';
import { Check, Copy, Database } from 'lucide-react';
import { Modal } from '../ui/Modal';
import { Button } from '../ui/Button';
import { warehouseService } from '../../lib/supabase/warehouseService';

interface DeploymentGuideModalProps {
  open: boolean;
  onClose: () => void;
  onResetDemoData: () => void;
}

const ENV_TEMPLATE = `VITE_SUPABASE_URL="https://YOUR-PROJECT-REF.supabase.co"
VITE_SUPABASE_ANON_KEY="YOUR-SUPABASE-ANON-KEY"`;

export function DeploymentGuideModal({
  open,
  onClose,
  onResetDemoData,
}: DeploymentGuideModalProps) {
  const [copiedEnv, setCopiedEnv] = useState(false);
  const isLive = warehouseService.isLiveSupabase();

  const copyEnv = async () => {
    await navigator.clipboard.writeText(ENV_TEMPLATE);
    setCopiedEnv(true);
    setTimeout(() => setCopiedEnv(false), 1800);
  };

  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Konfigurasi Supabase, VS Code & Vercel"
      subtitle="Panduan cepat menghubungkan aplikasi ini ke proyek Supabase produksi Anda."
      maxWidth="lg"
      footer={
        <div className="flex items-center justify-between gap-3">
          {!isLive ? (
            <Button variant="secondary" size="sm" onClick={onResetDemoData}>
              Reset Data Demo Lokal
            </Button>
          ) : (
            <span className="text-xs text-emerald-700 font-medium">
              Terhubung ke Supabase Live
            </span>
          )}
          <Button variant="primary" size="sm" onClick={onClose}>
            Tutup
          </Button>
        </div>
      }
    >
      <div className="space-y-4 text-xs text-slate-700 leading-relaxed">
        <div className="p-3.5 rounded-xl border border-slate-200 bg-slate-50 flex items-start gap-3">
          <Database className="w-5 h-5 text-blue-600 shrink-0 mt-0.5" />
          <div>
            <p className="font-semibold text-slate-900">
              Status Koneksi:{' '}
              {isLive
                ? 'Live Supabase PostgreSQL & Auth'
                : 'Mode Pratinjau Lokal (Persistensi Browser)'}
            </p>
            <p className="text-slate-600 mt-0.5">
              Aplikasi otomatis beralih ke Supabase Auth, PostgreSQL RPC, Storage, dan Realtime
              begitu variabel lingkungan diisi di <code className="font-mono">.env.local</code> atau
              Vercel Environment Variables.
            </p>
          </div>
        </div>

        <div className="space-y-2">
          <h4 className="font-semibold text-slate-900">
            1. Pasang Skema SQL di Supabase
          </h4>
          <p>
            Buka <strong>Supabase Dashboard → SQL Editor</strong>, lalu salin dan jalankan isi
            file <code className="font-mono bg-slate-100 px-1.5 py-0.5 rounded">supabase/schema.sql</code>{' '}
            untuk membuat tabel <code className="font-mono">profiles</code>,{' '}
            <code className="font-mono">categories</code>,{' '}
            <code className="font-mono">materials</code>,{' '}
            <code className="font-mono">stock_transactions</code>, trigger user baru, kebijakan RLS,
            dan fungsi atomik <code className="font-mono">handle_stock_transaction</code>.
          </p>
        </div>

        <div className="space-y-2">
          <div className="flex items-center justify-between">
            <h4 className="font-semibold text-slate-900">
              2. Konfigurasi <code className="font-mono">.env.local</code> di VS Code
            </h4>
            <button
              type="button"
              onClick={copyEnv}
              className="inline-flex items-center gap-1 text-blue-600 hover:text-blue-700 font-medium cursor-pointer"
            >
              {copiedEnv ? <Check className="w-3.5 h-3.5" /> : <Copy className="w-3.5 h-3.5" />}
              {copiedEnv ? 'Tersalin' : 'Salin'}
            </button>
          </div>
          <pre className="p-3 rounded-lg bg-slate-900 text-slate-100 font-mono text-[11px] overflow-x-auto">
            {ENV_TEMPLATE}
          </pre>
        </div>

        <div className="space-y-1.5">
          <h4 className="font-semibold text-slate-900">
            3. Push ke GitHub & Deploy ke Vercel
          </h4>
          <p>
            Jalankan <code className="font-mono bg-slate-100 px-1 rounded">npm install</code> dan{' '}
            <code className="font-mono bg-slate-100 px-1 rounded">npm run build</code> untuk
            memverifikasi bebas error, lalu hubungkan repositori GitHub ke Vercel dan tambahkan
            kedua variabel env di atas pada pengaturan proyek Vercel.
          </p>
        </div>
      </div>
    </Modal>
  );
}
