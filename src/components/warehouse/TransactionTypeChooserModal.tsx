import React from 'react';
import { ArrowDownToLine, ArrowUpFromLine } from 'lucide-react';
import { Modal } from '../ui/Modal';

interface TransactionTypeChooserModalProps {
  open: boolean;
  onClose: () => void;
  onChoose: (type: 'in' | 'out') => void;
}

export function TransactionTypeChooserModal({
  open,
  onClose,
  onChoose,
}: TransactionTypeChooserModalProps) {
  return (
    <Modal
      open={open}
      onClose={onClose}
      title="Catat Transaksi"
      subtitle="Transaksi apa yang ingin Anda lakukan?"
      maxWidth="md"
    >
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <button
          type="button"
          onClick={() => onChoose('in')}
          className="min-h-[104px] p-4 rounded-xl border border-emerald-200 bg-emerald-50 hover:bg-emerald-100 text-left transition-colors cursor-pointer"
        >
          <span className="w-9 h-9 rounded-lg bg-emerald-600 text-white flex items-center justify-center">
            <ArrowDownToLine className="w-5 h-5" />
          </span>
          <span className="block text-sm font-semibold text-emerald-900 mt-3">
            Material Masuk
          </span>
          <span className="block text-xs text-emerald-800 mt-0.5">
            Tambah stok dari barang yang diterima
          </span>
        </button>

        <button
          type="button"
          onClick={() => onChoose('out')}
          className="min-h-[104px] p-4 rounded-xl border border-amber-200 bg-amber-50 hover:bg-amber-100 text-left transition-colors cursor-pointer"
        >
          <span className="w-9 h-9 rounded-lg bg-amber-600 text-white flex items-center justify-center">
            <ArrowUpFromLine className="w-5 h-5" />
          </span>
          <span className="block text-sm font-semibold text-amber-900 mt-3">
            Material Keluar
          </span>
          <span className="block text-xs text-amber-800 mt-0.5">
            Kurangi stok untuk pemakaian atau pengiriman
          </span>
        </button>
      </div>
    </Modal>
  );
}
